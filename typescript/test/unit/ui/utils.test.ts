import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  updateUIStrings,
  copyText,
  initSkinModeChangeButton,
  isElementHiddenByStyle,
  applyHiddenFallback,
  applyOpacityHiddenFallback,
  applyStageMinimalFallback
} from '@/core/ui/utils';
import { initI18nEngine } from '@/core/i18n';
import { ENGINE_MODE_MAP } from '@/core/constants';
import type { I18nEngine } from '@core';
import type { UiContext } from '@/core/ui/types';

describe('UI Utilities (updateUIStrings, copyText, initSkinModeChangeButton)', () => {
  let container: HTMLElement;
  let i18nEngine: I18nEngine;

  beforeEach(() => {
    container = document.createElement('div');
    i18nEngine = initI18nEngine({ locale: 'zh-TW' });
  });

  describe('updateUIStrings', () => {
    it('should update text, html, placeholder, and aria labels according to data-i18n tags', () => {
      const pText = document.createElement('p');
      pText.setAttribute('data-i18n', 'ui.voice.standby');
      container.appendChild(pText);

      const pHtml = document.createElement('p');
      pHtml.setAttribute('data-i18n-html', 'ui.directWarn');
      container.appendChild(pHtml);

      const input = document.createElement('input');
      input.setAttribute('data-i18n-placeholder', 'ui.input.placeholder');
      container.appendChild(input);

      const btn = document.createElement('button');
      btn.setAttribute('data-i18n-aria', 'ui.mic.ariaLabel');
      container.appendChild(btn);

      updateUIStrings(container, i18nEngine);

      expect(pText.textContent).toBe('即時語音待命');
      expect(pHtml.innerHTML).toContain('embed.js');
      expect(input.getAttribute('placeholder')).toBe('打字問我也可以…');
      expect(btn.getAttribute('aria-label')).toBe('開始即時語音對話');
    });

    it('should do nothing if container or i18nEngine is invalid', () => {
      expect(() =>
        updateUIStrings(null as unknown as HTMLElement, i18nEngine)
      ).not.toThrow();
      expect(() =>
        updateUIStrings(
          container,
          null as unknown as Parameters<typeof updateUIStrings>[1]
        )
      ).not.toThrow();
    });
  });

  describe('copyText', () => {
    it('should copy text using navigator.clipboard if available', async () => {
      const originalClipboard = navigator.clipboard;
      const writeTextMock = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: writeTextMock },
        configurable: true
      });

      await copyText('複製的測試文字');
      expect(writeTextMock).toHaveBeenCalledWith('複製的測試文字');

      Object.defineProperty(navigator, 'clipboard', {
        value: originalClipboard,
        configurable: true
      });
    });

    it('should fallback to execCommand if clipboard API is not available', async () => {
      const originalClipboard = navigator.clipboard;
      Object.defineProperty(navigator, 'clipboard', {
        value: null,
        configurable: true
      });
      document.execCommand = vi.fn().mockReturnValue(true);

      await copyText('Fallback 複製');
      expect(document.execCommand).toHaveBeenCalledWith('copy');

      Reflect.deleteProperty(document, 'execCommand');
      Object.defineProperty(navigator, 'clipboard', {
        value: originalClipboard,
        configurable: true
      });
    });
  });

  describe('initSkinModeChangeButton', () => {
    let mockContext: {
      uiDom: { skinModeButtonEl: HTMLButtonElement };
      skinEngine: {
        engineMode: string;
      };
    };
    let skinModeButtonEl: HTMLButtonElement;

    beforeEach(() => {
      skinModeButtonEl = document.createElement('button');
      mockContext = {
        uiDom: { skinModeButtonEl },
        skinEngine: {
          engineMode: ENGINE_MODE_MAP.twoDimensional
        }
      };
    });

    it('should display skin mode toggle button only when has2D, has3D, and enableSkinModeToggle are all true', () => {
      initSkinModeChangeButton(mockContext as unknown as UiContext, {
        has2D: true,
        has3D: true,
        enableSkinModeToggle: true
      });
      expect(skinModeButtonEl.getAttribute('css-is-hidden')).toBeNull();
      expect(skinModeButtonEl.style.display).toBe('');
      expect(skinModeButtonEl.textContent).toBe('2D');

      initSkinModeChangeButton(mockContext as unknown as UiContext, {
        has2D: true,
        has3D: false,
        enableSkinModeToggle: true
      });
      expect(skinModeButtonEl.getAttribute('css-is-hidden')).toBe('true');
      expect(skinModeButtonEl.style.display).toBe('none');

      initSkinModeChangeButton(mockContext as unknown as UiContext, {
        has2D: false,
        has3D: true,
        enableSkinModeToggle: true
      });
      expect(skinModeButtonEl.getAttribute('css-is-hidden')).toBe('true');
      expect(skinModeButtonEl.style.display).toBe('none');

      initSkinModeChangeButton(mockContext as unknown as UiContext, {
        has2D: true,
        has3D: true,
        enableSkinModeToggle: false
      });
      expect(skinModeButtonEl.getAttribute('css-is-hidden')).toBe('true');
      expect(skinModeButtonEl.style.display).toBe('none');
    });

    it('should not inject inline display on skinModeButtonEl when CSS already hides it', () => {
      const spy = vi.spyOn(window, 'getComputedStyle').mockReturnValue({
        display: 'none',
        visibility: 'visible',
        opacity: '1',
        pointerEvents: 'auto',
        width: 'auto',
        height: 'auto',
        transitionProperty: 'none',
        transitionDuration: '0s',
        animationName: 'none',
        animationDuration: '0s'
      } as CSSStyleDeclaration);
      try {
        initSkinModeChangeButton(mockContext as unknown as UiContext, {
          has2D: true,
          has3D: false,
          enableSkinModeToggle: true
        });
        expect(skinModeButtonEl.getAttribute('css-is-hidden')).toBe('true');
        expect(skinModeButtonEl.style.display).toBe('');
      } finally {
        spy.mockRestore();
      }
    });

    it('should toggle engineMode between 2D and 3D when clicking engine button', () => {
      initSkinModeChangeButton(mockContext as unknown as UiContext, {
        has2D: true,
        has3D: true,
        enableSkinModeToggle: true
      });

      // Current mode is 2D, clicking should switch to 3D
      skinModeButtonEl.click();
      expect(mockContext.skinEngine.engineMode).toBe(
        ENGINE_MODE_MAP.threeDimensional
      );

      // Now mode is 3D, clicking should switch back to 2D
      mockContext.skinEngine.engineMode = ENGINE_MODE_MAP.threeDimensional;
      skinModeButtonEl.click();
      expect(mockContext.skinEngine.engineMode).toBe(
        ENGINE_MODE_MAP.twoDimensional
      );
    });
  });

  describe('isElementHiddenByStyle', () => {
    it('should return false for a default visible element (including JSDOM auto dimensions)', () => {
      const el = document.createElement('div');
      document.body.appendChild(el);
      try {
        expect(isElementHiddenByStyle(el)).toBe(false);
        expect(
          isElementHiddenByStyle(null as unknown as HTMLElement)
        ).toBe(false);
      } finally {
        el.remove();
      }
    });

    it('should detect display: none and visibility: hidden / collapse', () => {
      const el = document.createElement('div');
      document.body.appendChild(el);
      try {
        el.style.display = 'none';
        expect(isElementHiddenByStyle(el)).toBe(true);

        el.style.display = 'block';
        el.style.visibility = 'hidden';
        expect(isElementHiddenByStyle(el)).toBe(true);

        el.style.visibility = 'collapse';
        expect(isElementHiddenByStyle(el)).toBe(true);

        el.style.visibility = 'visible';
        expect(isElementHiddenByStyle(el)).toBe(false);
      } finally {
        el.remove();
      }
    });

    it('should detect opacity: 0 and pointer-events: none', () => {
      const el = document.createElement('div');
      document.body.appendChild(el);
      try {
        el.style.opacity = '0';
        expect(isElementHiddenByStyle(el)).toBe(true);

        el.style.opacity = '0.5';
        expect(isElementHiddenByStyle(el)).toBe(false);

        el.style.pointerEvents = 'none';
        expect(isElementHiddenByStyle(el)).toBe(true);

        el.style.pointerEvents = 'auto';
        expect(isElementHiddenByStyle(el)).toBe(false);
      } finally {
        el.remove();
      }
    });

    it('should detect explicit 0px width or height without false positives on auto or positive sizes', () => {
      const el = document.createElement('div');
      document.body.appendChild(el);
      try {
        el.style.width = '0px';
        expect(isElementHiddenByStyle(el)).toBe(true);

        el.style.width = '100px';
        el.style.height = '0px';
        expect(isElementHiddenByStyle(el)).toBe(true);

        el.style.height = '40px';
        expect(isElementHiddenByStyle(el)).toBe(false);
      } finally {
        el.remove();
      }
    });

    it('should detect active hiding CSS transitions while ignoring 0s/0ms or non-hiding hover transitions', () => {
      const el = document.createElement('div');
      const spy = vi.spyOn(window, 'getComputedStyle');
      try {
        const makeStyle = (
          overrides: Partial<CSSStyleDeclaration>
        ): CSSStyleDeclaration =>
          ({
            display: 'block',
            visibility: 'visible',
            opacity: '1',
            pointerEvents: 'auto',
            width: 'auto',
            height: 'auto',
            transitionProperty: 'none',
            transitionDuration: '0s',
            animationName: 'none',
            animationDuration: '0s',
            ...overrides
          }) as CSSStyleDeclaration;

        spy.mockReturnValue(
          makeStyle({
            transitionProperty: 'opacity',
            transitionDuration: '0.25s'
          })
        );
        expect(isElementHiddenByStyle(el)).toBe(true);

        spy.mockReturnValue(
          makeStyle({
            transitionProperty: 'color, max-height',
            transitionDuration: '0s, 200ms'
          })
        );
        expect(isElementHiddenByStyle(el)).toBe(true);

        spy.mockReturnValue(
          makeStyle({
            transitionProperty: 'opacity',
            transitionDuration: '0s'
          })
        );
        expect(isElementHiddenByStyle(el)).toBe(false);

        spy.mockReturnValue(
          makeStyle({
            transitionProperty: 'opacity',
            transitionDuration: '0ms'
          })
        );
        expect(isElementHiddenByStyle(el)).toBe(false);

        spy.mockReturnValue(
          makeStyle({
            transitionProperty: 'background-color, box-shadow',
            transitionDuration: '0.15s, 0.15s'
          })
        );
        expect(isElementHiddenByStyle(el)).toBe(false);
      } finally {
        spy.mockRestore();
      }
    });

    it('should detect active CSS animations and ignore none or 0s animations', () => {
      const el = document.createElement('div');
      const spy = vi.spyOn(window, 'getComputedStyle');
      try {
        const makeStyle = (
          overrides: Partial<CSSStyleDeclaration>
        ): CSSStyleDeclaration =>
          ({
            display: 'block',
            visibility: 'visible',
            opacity: '1',
            pointerEvents: 'auto',
            width: 'auto',
            height: 'auto',
            transitionProperty: 'none',
            transitionDuration: '0s',
            animationName: 'none',
            animationDuration: '0s',
            ...overrides
          }) as CSSStyleDeclaration;

        spy.mockReturnValue(
          makeStyle({
            animationName: 'fadeOut',
            animationDuration: '0.3s'
          })
        );
        expect(isElementHiddenByStyle(el)).toBe(true);

        spy.mockReturnValue(
          makeStyle({
            animationName: 'fadeOut',
            animationDuration: ''
          })
        );
        expect(isElementHiddenByStyle(el)).toBe(true);

        spy.mockReturnValue(
          makeStyle({
            animationName: 'fadeOut',
            animationDuration: '0s'
          })
        );
        expect(isElementHiddenByStyle(el)).toBe(false);

        spy.mockReturnValue(
          makeStyle({
            animationName: 'none, none',
            animationDuration: '0.3s, 0.3s'
          })
        );
        expect(isElementHiddenByStyle(el)).toBe(false);
      } finally {
        spy.mockRestore();
      }
    });
  });

  describe('defensive CSS fallback helpers', () => {
    const makeComputedStyle = (
      overrides: Partial<CSSStyleDeclaration> = {}
    ): CSSStyleDeclaration =>
      ({
        display: 'block',
        visibility: 'visible',
        opacity: '1',
        pointerEvents: 'auto',
        width: 'auto',
        height: 'auto',
        transitionProperty: 'none',
        transitionDuration: '0s',
        animationName: 'none',
        animationDuration: '0s',
        ...overrides
      }) as CSSStyleDeclaration;

    describe('applyHiddenFallback', () => {
      it('should apply display: none when unstyled and clear it when shown', () => {
        const el = document.createElement('div');
        document.body.appendChild(el);
        try {
          applyHiddenFallback(el, true);
          expect(el.style.display).toBe('none');

          // Consecutive hide preserves fallback safely
          applyHiddenFallback(el, true);
          expect(el.style.display).toBe('none');

          applyHiddenFallback(el, false);
          expect(el.style.display).toBe('');
        } finally {
          el.remove();
        }
      });

      it('should not inject inline display when CSS already hides or animates the element', () => {
        const el = document.createElement('div');
        const spy = vi.spyOn(window, 'getComputedStyle');
        try {
          spy.mockReturnValue(makeComputedStyle({ opacity: '0' }));
          applyHiddenFallback(el, true);
          expect(el.style.display).toBe('');

          spy.mockReturnValue(
            makeComputedStyle({
              transitionProperty: 'opacity',
              transitionDuration: '0.2s'
            })
          );
          applyHiddenFallback(el, true);
          expect(el.style.display).toBe('');
        } finally {
          spy.mockRestore();
        }
      });

      it('should safely ignore non-HTMLElement inputs', () => {
        expect(() =>
          applyHiddenFallback(null as unknown as HTMLElement, true)
        ).not.toThrow();
      });
    });

    describe('applyOpacityHiddenFallback', () => {
      it('should apply opacity: 0 and pointer-events: none when unstyled and clear them when shown', () => {
        const el = document.createElement('div');
        document.body.appendChild(el);
        try {
          applyOpacityHiddenFallback(el, true);
          expect(el.style.opacity).toBe('0');
          expect(el.style.pointerEvents).toBe('none');
          expect(el.style.display).toBe('');

          applyOpacityHiddenFallback(el, false);
          expect(el.style.opacity).toBe('');
          expect(el.style.pointerEvents).toBe('');
        } finally {
          el.remove();
        }
      });

      it('should not inject inline styles when CSS already hides the element', () => {
        const el = document.createElement('div');
        const spy = vi.spyOn(window, 'getComputedStyle');
        try {
          spy.mockReturnValue(makeComputedStyle({ visibility: 'hidden' }));
          applyOpacityHiddenFallback(el, true);
          expect(el.style.opacity).toBe('');
          expect(el.style.pointerEvents).toBe('');
        } finally {
          spy.mockRestore();
        }
      });

      it('should safely ignore non-HTMLElement inputs', () => {
        expect(() =>
          applyOpacityHiddenFallback(null as unknown as HTMLElement, true)
        ).not.toThrow();
      });
    });

    describe('applyStageMinimalFallback', () => {
      it('should apply off-screen minimal styles without display: none and clear them when expanded', () => {
        const stageEl = document.createElement('div');
        document.body.appendChild(stageEl);
        try {
          applyStageMinimalFallback(stageEl, true);
          expect(stageEl.style.left).toBe('100vw');
          expect(stageEl.style.opacity).toBe('0');
          expect(stageEl.style.pointerEvents).toBe('none');
          expect(stageEl.style.userSelect).toBe('none');
          expect(stageEl.style.display).toBe('');

          applyStageMinimalFallback(stageEl, false);
          expect(stageEl.style.left).toBe('');
          expect(stageEl.style.opacity).toBe('');
          expect(stageEl.style.pointerEvents).toBe('');
          expect(stageEl.style.userSelect).toBe('');
          expect(stageEl.style.display).toBe('');
        } finally {
          stageEl.remove();
        }
      });

      it('should not inject inline styles when CSS already hides or transitions the stage', () => {
        const stageEl = document.createElement('div');
        const spy = vi.spyOn(window, 'getComputedStyle');
        try {
          spy.mockReturnValue(
            makeComputedStyle({
              opacity: '0',
              pointerEvents: 'none'
            })
          );
          applyStageMinimalFallback(stageEl, true);
          expect(stageEl.style.left).toBe('');
          expect(stageEl.style.opacity).toBe('');
          expect(stageEl.style.pointerEvents).toBe('');
          expect(stageEl.style.userSelect).toBe('');
          expect(stageEl.style.display).toBe('');

          spy.mockReturnValue(
            makeComputedStyle({
              transitionProperty: 'transform, opacity',
              transitionDuration: '0.25s, 0.25s'
            })
          );
          applyStageMinimalFallback(stageEl, true);
          expect(stageEl.style.left).toBe('');
          expect(stageEl.style.opacity).toBe('');
        } finally {
          spy.mockRestore();
        }
      });

      it('should safely ignore non-HTMLElement inputs', () => {
        expect(() =>
          applyStageMinimalFallback(null as unknown as HTMLElement, true)
        ).not.toThrow();
      });
    });
  });
});
