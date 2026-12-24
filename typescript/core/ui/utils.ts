import type { I18nEngine } from '@/core/i18n';
import { ENGINE_MODE_MAP } from '@/core/constants';
import { assignPropertySafely } from '@/core/utils';
import type { UiContext, SkinModeToggleOptions } from './types';

/**
 * CSS `transition-property` names that can animate hiding, fading, sliding, or
 * collapsing an element. Non-hiding hover transitions (e.g. `color`, `background-color`,
 * `box-shadow`) are intentionally excluded so they do not suppress defensive fallbacks.
 */
const HIDING_TRANSITION_PROPERTIES = new Set<string>([
  'all',
  'opacity',
  'visibility',
  'transform',
  'translate',
  'scale',
  'width',
  'height',
  'max-width',
  'max-height',
  'left',
  'right',
  'top',
  'bottom',
  'inset',
  'clip-path'
]);

/**
 * Checks whether a comma-separated CSS duration string (e.g. `'0s, 200ms'`) contains
 * at least one positive duration greater than zero.
 *
 * @param rawDuration - Raw computed `transitionDuration` or `animationDuration` string.
 * @returns `true` if any duration entry is strictly greater than `0`.
 */
function hasNonZeroCssDuration(rawDuration: string): boolean {
  if (typeof rawDuration !== 'string' || rawDuration.trim() === '') {
    return false;
  }
  const parts = rawDuration.split(',');
  return parts.some((part) => {
    const trimmed = part.trim();
    if (trimmed === '') {
      return false;
    }
    const parsed = Number.parseFloat(trimmed);
    return Number.isFinite(parsed) === true && parsed > 0;
  });
}

/**
 * Checks whether a computed CSS dimension value is explicitly zero (`'0px'` or `'0'`),
 * avoiding `'auto'` or layout-dependent measurement APIs that always return `0` in JSDOM.
 *
 * @param rawDimension - Raw computed `width` or `height` string.
 * @returns `true` if the dimension is explicitly zero.
 */
function isZeroDimensionValue(rawDimension: string): boolean {
  if (typeof rawDimension !== 'string') {
    return false;
  }
  const trimmed = rawDimension.trim();
  return trimmed === '0px' || trimmed === '0';
}

/**
 * Checks whether the element currently has an active CSS transition targeting any
 * hiding/collapsing property listed in {@link HIDING_TRANSITION_PROPERTIES} with a
 * non-zero duration.
 *
 * @param computedStyle - Live `CSSStyleDeclaration` returned by `window.getComputedStyle`.
 * @returns `true` if a hiding CSS transition is active.
 */
function hasActiveHidingTransition(
  computedStyle: CSSStyleDeclaration
): boolean {
  if (
    typeof computedStyle.transitionProperty !== 'string' ||
    computedStyle.transitionProperty.trim() === ''
  ) {
    return false;
  }
  const properties = computedStyle.transitionProperty
    .split(',')
    .map((prop) => prop.trim().toLowerCase())
    .filter((prop) => prop !== '' && prop !== 'none');

  if (properties.length === 0) {
    return false;
  }

  const durations =
    typeof computedStyle.transitionDuration === 'string'
      ? computedStyle.transitionDuration.split(',').map((d) => d.trim())
      : [];

  if (durations.length === 0) {
    return false;
  }

  return properties.some((prop, index) => {
    if (HIDING_TRANSITION_PROPERTIES.has(prop) === false) {
      return false;
    }
    const durationToken = durations[index % durations.length] ?? '';
    return hasNonZeroCssDuration(durationToken) === true;
  });
}

/**
 * Checks whether the element currently has an active non-`none` CSS animation with a
 * positive (or unset in JSDOM) duration.
 *
 * @param computedStyle - Live `CSSStyleDeclaration` returned by `window.getComputedStyle`.
 * @returns `true` if a CSS animation is active.
 */
function hasActiveCssAnimation(computedStyle: CSSStyleDeclaration): boolean {
  if (
    typeof computedStyle.animationName !== 'string' ||
    computedStyle.animationName.trim() === ''
  ) {
    return false;
  }
  const names = computedStyle.animationName
    .split(',')
    .map((name) => name.trim().toLowerCase())
    .filter((name) => name !== '' && name !== 'none');

  if (names.length === 0) {
    return false;
  }

  const rawDuration =
    typeof computedStyle.animationDuration === 'string'
      ? computedStyle.animationDuration.trim()
      : '';

  if (rawDuration === '') {
    return true;
  }

  return hasNonZeroCssDuration(rawDuration) === true;
}

/**
 * Checks whether an element is already hidden by computed CSS styles or actively
 * running a hiding CSS transition/animation, so defensive inline fallbacks do not
 * override custom stylesheets or interrupt fade/collapse animations.
 *
 * @param el - Target DOM element to inspect.
 * @returns `true` if CSS already hides or animates hiding the element; otherwise `false`.
 */
export function isElementHiddenByStyle(el: HTMLElement): boolean {
  if (
    el instanceof HTMLElement === false ||
    typeof window !== 'object' ||
    window === null ||
    typeof window.getComputedStyle !== 'function'
  ) {
    return false;
  }

  const computedStyle = window.getComputedStyle(el);

  if (computedStyle.display === 'none') {
    return true;
  }

  if (
    computedStyle.visibility === 'hidden' ||
    computedStyle.visibility === 'collapse'
  ) {
    return true;
  }

  if (
    typeof computedStyle.opacity === 'string' &&
    computedStyle.opacity.trim() !== ''
  ) {
    const parsedOpacity = Number.parseFloat(computedStyle.opacity);
    if (Number.isFinite(parsedOpacity) === true && parsedOpacity === 0) {
      return true;
    }
  }

  if (computedStyle.pointerEvents === 'none') {
    return true;
  }

  if (
    isZeroDimensionValue(computedStyle.width) === true ||
    isZeroDimensionValue(computedStyle.height) === true
  ) {
    return true;
  }

  if (
    hasActiveHidingTransition(computedStyle) === true ||
    hasActiveCssAnimation(computedStyle) === true
  ) {
    return true;
  }

  return false;
}

/**
 * Applies a defensive `display: none` fallback when hiding a general UI element
 * only if no CSS rule or hiding transition/animation has already hidden it.
 * Clears the fallback inline `display` when `shouldHide` is `false`.
 *
 * @param el - Target UI element to hide or restore.
 * @param shouldHide - `true` to ensure hidden fallback; `false` to clear inline `display`.
 */
export function applyHiddenFallback(
  el: HTMLElement,
  shouldHide: boolean
): void {
  if (el instanceof HTMLElement === false) {
    return;
  }
  if (shouldHide !== true) {
    el.style.display = '';
    return;
  }
  if (isElementHiddenByStyle(el) === false) {
    el.style.display = 'none';
  }
}

/**
 * Applies a defensive `opacity: 0; pointer-events: none` fallback when hiding an
 * overlay/bubble element only if no CSS rule or hiding transition/animation has
 * already hidden it. Clears the fallback inline styles when `shouldHide` is `false`.
 *
 * @param el - Target overlay or bubble element to hide or restore.
 * @param shouldHide - `true` to ensure opacity hidden fallback; `false` to clear inline styles.
 */
export function applyOpacityHiddenFallback(
  el: HTMLElement,
  shouldHide: boolean
): void {
  if (el instanceof HTMLElement === false) {
    return;
  }
  if (shouldHide !== true) {
    el.style.opacity = '';
    el.style.pointerEvents = '';
    return;
  }
  if (isElementHiddenByStyle(el) === false) {
    el.style.opacity = '0';
    el.style.pointerEvents = 'none';
  }
}

/**
 * Applies a defensive off-screen minimal fallback specifically for the WebGL avatar
 * stage element (`#stage`) without ever setting `display: none`, preserving Live2D /
 * VRM canvas dimensions and WebGL context stability when default CSS is not loaded.
 *
 * @param el - Target avatar stage element (`#stage`).
 * @param isMinimal - `true` when minimized off-screen; `false` to clear fallback inline styles.
 */
export function applyStageMinimalFallback(
  el: HTMLElement,
  isMinimal: boolean
): void {
  if (el instanceof HTMLElement === false) {
    return;
  }
  if (isMinimal !== true) {
    el.style.left = '';
    el.style.opacity = '';
    el.style.pointerEvents = '';
    el.style.userSelect = '';
    return;
  }
  if (isElementHiddenByStyle(el) === false) {
    el.style.left = '100vw';
    el.style.opacity = '0';
    el.style.pointerEvents = 'none';
    el.style.userSelect = 'none';
  }
}

/**
 * Traverses and updates all elements in the container matching `data-i18n`, `data-i18n-html`, `data-i18n-placeholder`, and `data-i18n-aria`.
 */
export function updateUIStrings(
  container: HTMLElement,
  i18nEngine: I18nEngine
): void {
  if (
    container instanceof HTMLElement === false ||
    typeof i18nEngine?.t !== 'function'
  ) {
    return;
  }

  container.querySelectorAll('[data-i18n]').forEach((element) => {
    const key = element.getAttribute('data-i18n');
    if (typeof key === 'string' && key !== '') {
      element.textContent = i18nEngine.t(key);
    }
  });

  container.querySelectorAll('[data-i18n-html]').forEach((element) => {
    const key = element.getAttribute('data-i18n-html');
    if (typeof key === 'string' && key !== '') {
      element.innerHTML = i18nEngine.t(key);
    }
  });

  container.querySelectorAll('[data-i18n-placeholder]').forEach((element) => {
    const key = element.getAttribute('data-i18n-placeholder');
    if (typeof key === 'string' && key !== '') {
      element.setAttribute('placeholder', i18nEngine.t(key));
    }
  });

  container.querySelectorAll('[data-i18n-aria]').forEach((element) => {
    const key = element.getAttribute('data-i18n-aria');
    if (typeof key === 'string' && key !== '') {
      element.setAttribute('aria-label', i18nEngine.t(key));
    }
  });
}

/**
 * Copies the provided string text to the system clipboard using the modern Clipboard API or execCommand fallback.
 */
export function copyText(text: string): Promise<void> {
  if (
    typeof navigator === 'object' &&
    navigator !== null &&
    typeof navigator.clipboard === 'object' &&
    navigator.clipboard !== null &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    return navigator.clipboard.writeText(text);
  }
  const textAreaElement = document.createElement('textarea');
  textAreaElement.value = text;
  textAreaElement.style.position = 'fixed';
  textAreaElement.style.opacity = '0';
  document.body.appendChild(textAreaElement);
  textAreaElement.select();
  try {
    document.execCommand('copy');
  } finally {
    textAreaElement.remove();
  }
  return Promise.resolve();
}

/**
 * Initializes and syncs the 2D / 3D model skin mode toggle button based on model availability and configuration.
 */
export function initSkinModeChangeButton(
  context: UiContext | null = null,
  options?: SkinModeToggleOptions
): void {
  const skinModeButtonEl = context?.uiDom?.skinModeButtonEl;
  if (skinModeButtonEl instanceof HTMLElement === false) {
    console.error(
      '[aiAvatar initSkinModeChangeButton] skinModeButtonEl is not an HTMLElement'
    );
    return;
  }

  const has2D = options?.has2D === true;
  const has3D = options?.has3D === true;
  const enableSkinModeToggle = options?.enableSkinModeToggle !== false;

  const shouldShow =
    enableSkinModeToggle === true && has2D === true && has3D === true;

  if (shouldShow === true) {
    skinModeButtonEl.removeAttribute('css-is-hidden');
    applyHiddenFallback(skinModeButtonEl, false);
    if (context?.skinEngine?.engineMode === ENGINE_MODE_MAP.threeDimensional) {
      skinModeButtonEl.textContent = '3D';
    } else {
      skinModeButtonEl.textContent = '2D';
    }

    if (typeof skinModeButtonEl.onclick !== 'function') {
      skinModeButtonEl.onclick = () => {
        const skinEngine = context?.skinEngine;
        if (typeof skinEngine === 'object' && skinEngine !== null) {
          const nextMode =
            skinEngine.engineMode === ENGINE_MODE_MAP.threeDimensional
              ? ENGINE_MODE_MAP.twoDimensional
              : ENGINE_MODE_MAP.threeDimensional;
          assignPropertySafely(
            skinEngine,
            'engineMode',
            nextMode,
            'skinEngine'
          );
        }
      };
    }
  } else {
    skinModeButtonEl.setAttribute('css-is-hidden', 'true');
    applyHiddenFallback(skinModeButtonEl, true);
  }
}
