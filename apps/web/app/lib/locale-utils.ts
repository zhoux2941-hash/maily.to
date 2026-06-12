/**
 * BCP 47 locale utilities: validation, display names, RTL detection.
 */

// Common locales with display names
const LOCALE_DISPLAY_NAMES: Record<string, string> = {
  en: 'English',
  fr: 'French',
  de: 'German',
  es: 'Spanish',
  pt: 'Portuguese',
  it: 'Italian',
  nl: 'Dutch',
  pl: 'Polish',
  ru: 'Russian',
  uk: 'Ukrainian',
  ja: 'Japanese',
  ko: 'Korean',
  zh: 'Chinese',
  'zh-CN': 'Chinese (Simplified)',
  'zh-TW': 'Chinese (Traditional)',
  ar: 'Arabic',
  he: 'Hebrew',
  hi: 'Hindi',
  th: 'Thai',
  vi: 'Vietnamese',
  id: 'Indonesian',
  ms: 'Malay',
  tr: 'Turkish',
  sv: 'Swedish',
  da: 'Danish',
  fi: 'Finnish',
  nb: 'Norwegian (Bokmal)',
  cs: 'Czech',
  el: 'Greek',
  ro: 'Romanian',
  hu: 'Hungarian',
  bg: 'Bulgarian',
  hr: 'Croatian',
  sk: 'Slovak',
  sl: 'Slovenian',
  et: 'Estonian',
  lv: 'Latvian',
  lt: 'Lithuanian',
  ca: 'Catalan',
  eu: 'Basque',
  gl: 'Galician',
};

// RTL locales
const RTL_LOCALES = new Set([
  'ar',
  'he',
  'fa',
  'ur',
  'ps',
  'sd',
  'yi',
  'ckb',
]);

/**
 * Validate a BCP 47 locale string.
 * Accepts language codes like 'en', 'fr', 'zh-CN', 'pt-BR'.
 */
export function isValidLocale(locale: string): boolean {
  try {
    // Intl.getCanonicalLocales validates BCP 47
    const canonical = Intl.getCanonicalLocales(locale);
    return canonical.length > 0;
  } catch {
    return false;
  }
}

/**
 * Get the canonical form of a locale (e.g. 'en-us' -> 'en-US').
 */
export function canonicalizeLocale(locale: string): string {
  const canonical = Intl.getCanonicalLocales(locale);
  return canonical[0] || locale;
}

/**
 * Get a human-readable display name for a locale.
 */
export function getLocaleDisplayName(locale: string): string {
  if (LOCALE_DISPLAY_NAMES[locale]) {
    return LOCALE_DISPLAY_NAMES[locale];
  }

  // Try the Intl API for unknown locales
  try {
    return new Intl.DisplayNames([locale], { type: 'language' }).of(locale) || locale;
  } catch {
    return locale;
  }
}

/**
 * Detect if a locale is RTL.
 */
export function isRTLLocale(locale: string): boolean {
  const lang = locale.split('-')[0].toLowerCase();
  return RTL_LOCALES.has(lang);
}

/**
 * Common locales for the locale picker dropdown.
 */
export const COMMON_LOCALES = Object.keys(LOCALE_DISPLAY_NAMES).map(
  (code) => ({
    code,
    name: LOCALE_DISPLAY_NAMES[code],
  })
);
