import type { LocaleLabelInfo, SupportedLocale } from './types';

export type { LocaleLabelInfo, SupportedLocale };
export { DEFAULT_I18N_MESSAGES } from './locales';

/**
 * Built-in supported locale codes enumeration.
 */
export const LOCALE_MAP = {
  /** Traditional Chinese (Taiwan). */
  ZH_TW: 'zh-TW',
  /** English (United States). */
  EN_US: 'en-US',
  /** Japanese (Japan). */
  JA_JP: 'ja-JP',
  /** Korean (South Korea). */
  KO_KR: 'ko-KR'
} as const;

/**
 * Default locale code.
 */
export const DEFAULT_LOCALE: SupportedLocale = LOCALE_MAP.ZH_TW;

/**
 * Default list of supported locale codes.
 */
export const SUPPORTED_LOCALES: SupportedLocale[] = [
  LOCALE_MAP.ZH_TW,
  LOCALE_MAP.EN_US,
  LOCALE_MAP.JA_JP,
  LOCALE_MAP.KO_KR
];

/**
 * Mapping table of locale codes to display labels.
 */
export const LOCALE_LABELS: Record<string, LocaleLabelInfo> = {
  [LOCALE_MAP.ZH_TW]: { label: '繁體中文', shortLabel: '繁中' },
  [LOCALE_MAP.EN_US]: { label: 'English (US)', shortLabel: 'EN' },
  [LOCALE_MAP.JA_JP]: { label: '日本語', shortLabel: 'JA' },
  [LOCALE_MAP.KO_KR]: { label: '한국어', shortLabel: 'KO' }
};
