/**
 * Template dependency model + pure helpers.
 *
 * The heavy extraction (JSON walk + render-DOM parse + config) lives on the
 * `Maily` class (`maily.tsx`) because it needs access to the instance's variable
 * resolution, repeat expansion and config. Everything here is pure/synchronous so
 * it can be unit-tested in isolation and reused to build the warnings that every
 * surface (Preview / Copy HTML / Test Send) renders verbatim.
 */

export type DependencyType =
  | 'image' // image / inlineImage / logo / linkCard src (variable or literal)
  | 'button-link' // non-variable button.url
  | 'link' // non-variable link-mark href / image externalLink / linkCard link
  | 'variable-link' // ANY link / button / externalLink that is a variable
  | 'web-font' // theme.font.webFont.url
  | 'preview-text' // config.preview (rendered value)
  | 'tracking-pixel'; // config.openTrackingPixel

export interface TemplateDependency {
  type: DependencyType;
  /** Declared value: the variable name for variables, otherwise the URL/text. */
  value: string;
  isVariable: boolean;
  /**
   * Final landed value(s) from the render result. More than one for a `repeat`
   * expansion. A still-unresolved variable lands as its `{{placeholder}}`.
   */
  resolvedValues: string[];
  origin: 'content' | 'config';
  occurrences: number;
}

export type DependencyWarningCode =
  | 'empty-href'
  | 'invalid-url'
  | 'unresolved-variable'
  | 'insecure-url'
  | 'missing-web-font-url';

export interface DependencyWarning {
  level: 'error' | 'warning';
  code: DependencyWarningCode;
  /** Stable English string — rendered verbatim by every surface. */
  message: string;
  type: DependencyType;
  value: string;
}

export interface DependencyReport {
  dependencies: TemplateDependency[];
  warnings: DependencyWarning[];
}

const PLACEHOLDER_REGEX = /^\{\{[\s\S]*\}\}$/;
const SPECIAL_SCHEME_PREFIXES = ['mailto:', 'tel:', '#'];

/** A `{{variable}}` placeholder produced by the variable formatter. */
export function isPlaceholderValue(value: string): boolean {
  return PLACEHOLDER_REGEX.test(value.trim());
}

/** `mailto:` / `tel:` / `#` are intentionally treated as valid links. */
export function isSpecialScheme(value: string): boolean {
  const v = value.trim();
  return SPECIAL_SCHEME_PREFIXES.some((prefix) => v.startsWith(prefix));
}

export function isAbsoluteUrl(value: string): boolean {
  try {
    const _ = new URL(value);
    return true;
  } catch {
    return false;
  }
}

/**
 * A declared value is "valid" if it is empty (handled separately), a placeholder,
 * a special scheme, or a real absolute URL. Anything else (e.g. `foo/bar`) is
 * considered invalid.
 */
export function isValidDeclaredUrl(value: string): boolean {
  const v = value.trim();
  if (v === '') {
    return true; // emptiness is handled by the `empty-href` rule, not here
  }

  return isPlaceholderValue(v) || isSpecialScheme(v) || isAbsoluteUrl(v);
}

export function isInsecureUrl(value: string): boolean {
  return value.trim().toLowerCase().startsWith('http://');
}

const TYPE_LABELS: Record<DependencyType, string> = {
  image: 'image',
  'button-link': 'button link',
  link: 'link',
  'variable-link': 'variable link',
  'web-font': 'web font',
  'preview-text': 'preview text',
  'tracking-pixel': 'tracking pixel',
};

function typeLabel(type: DependencyType): string {
  return TYPE_LABELS[type];
}

const LINK_LIKE_TYPES: DependencyType[] = [
  'button-link',
  'link',
  'variable-link',
];

const URL_LIKE_TYPES: DependencyType[] = [
  'image',
  'button-link',
  'link',
  'variable-link',
];

/**
 * Build the warning list from the consolidated dependencies. This is the single
 * "口径" (criteria/wording): Preview, Copy HTML and Test Send all render these
 * messages verbatim, so the wording is guaranteed to be identical everywhere.
 */
export function buildWarnings(
  dependencies: TemplateDependency[]
): DependencyWarning[] {
  const warnings: DependencyWarning[] = [];

  for (const dep of dependencies) {
    const { type, value, isVariable, resolvedValues } = dep;

    // empty-href — a button/variable link with no value at all.
    if (!isVariable && type === 'button-link' && value.trim() === '') {
      warnings.push({
        level: 'error',
        code: 'empty-href',
        type,
        value,
        message: `A ${typeLabel(type)} has an empty URL.`,
      });
      continue;
    }
    if (isVariable && type === 'variable-link' && value.trim() === '') {
      warnings.push({
        level: 'error',
        code: 'empty-href',
        type,
        value,
        message: `A ${typeLabel(type)} has an empty URL.`,
      });
      continue;
    }

    // invalid-url — a non-empty literal value that is not a real URL.
    if (
      !isVariable &&
      URL_LIKE_TYPES.includes(type) &&
      value.trim() !== '' &&
      !isValidDeclaredUrl(value)
    ) {
      warnings.push({
        level: 'error',
        code: 'invalid-url',
        type,
        value,
        message: `Invalid URL for ${typeLabel(type)}: "${value}".`,
      });
    }

    // unresolved-variable — a variable whose value was never supplied, so it
    // still lands as a `{{placeholder}}`.
    if (
      isVariable &&
      resolvedValues.length > 0 &&
      resolvedValues.every((resolved) => isPlaceholderValue(resolved))
    ) {
      warnings.push({
        level: 'warning',
        code: 'unresolved-variable',
        type,
        value,
        message: `Variable ${typeLabel(type)} "${value}" is unresolved and will render as a placeholder.`,
      });
    }

    // insecure-url — a resolved value served over plain http.
    if (URL_LIKE_TYPES.includes(type)) {
      const insecure = resolvedValues.find((resolved) =>
        isInsecureUrl(resolved)
      );
      if (insecure) {
        warnings.push({
          level: 'warning',
          code: 'insecure-url',
          type,
          value: insecure,
          message: `Insecure (http) ${typeLabel(type)}: "${insecure}". Use https to avoid mixed-content blocking.`,
        });
      }
    }

    // missing-web-font-url — a font is configured but has no web font URL.
    if (type === 'web-font' && value.trim() === '') {
      warnings.push({
        level: 'warning',
        code: 'missing-web-font-url',
        type,
        value,
        message:
          'A web font is configured but has no web font URL; some clients will fall back to the default font.',
      });
    }
  }

  return warnings;
}

/** Whether a dependency is targeted by a given warning (for UI ⚠ markers). */
export function warningTargetsDependency(
  warning: DependencyWarning,
  dependency: TemplateDependency
): boolean {
  if (warning.type !== dependency.type) {
    return false;
  }

  if (warning.code === 'insecure-url') {
    return dependency.resolvedValues.includes(warning.value);
  }

  return warning.value === dependency.value;
}

export { LINK_LIKE_TYPES, typeLabel };
