import type {
  EditorThemeOptions,
  RendererThemeOptions,
  TemplateThemeConfig,
  ResolvedTheme,
  DeepProvenance,
  ThemeValueSource,
} from './theme';
import { DEFAULT_EDITOR_THEME, DEFAULT_RENDERER_THEME } from './theme';

type ThemeOptions = EditorThemeOptions & Partial<RendererThemeOptions>;

/**
 * Simple deep merge: merges source into target, returning a new object.
 * Arrays are replaced, not concatenated. Only plain objects are recursively merged.
 */
function deepMerge<T extends Record<string, any>>(
  target: T,
  source: Partial<T>
): T {
  const output = { ...target } as Record<string, any>;

  for (const key of Object.keys(source)) {
    const sourceVal = (source as Record<string, any>)[key];
    const targetVal = output[key];

    if (
      sourceVal !== null &&
      typeof sourceVal === 'object' &&
      !Array.isArray(sourceVal) &&
      targetVal !== null &&
      typeof targetVal === 'object' &&
      !Array.isArray(targetVal)
    ) {
      output[key] = deepMerge(targetVal, sourceVal);
    } else if (sourceVal !== undefined) {
      output[key] = sourceVal;
    }
  }

  return output as T;
}

/**
 * Deep-merge a source layer into the accumulated result,
 * tagging every leaf that gets written with the given source.
 */
function mergeLayerWithProvenance(
  accumulated: ThemeOptions,
  provenance: DeepProvenance<ThemeOptions>,
  layer: Partial<ThemeOptions> | undefined,
  source: ThemeValueSource
): { result: ThemeOptions; provenance: DeepProvenance<ThemeOptions> } {
  if (!layer) {
    return { result: accumulated, provenance };
  }

  const result = deepMerge(accumulated, layer) as ThemeOptions;
  const newProvenance = tagProvenance(provenance, layer, source);

  return { result, provenance: newProvenance };
}

/**
 * Recursively tag provenance for every leaf present in `layer`.
 */
function tagProvenance<T extends Record<string, any>>(
  existing: DeepProvenance<T>,
  layer: Partial<T>,
  source: ThemeValueSource
): DeepProvenance<T> {
  const out = { ...existing } as Record<string, any>;

  for (const key of Object.keys(layer) as (keyof T)[]) {
    const value = layer[key];
    if (value === undefined) continue;

    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      out[key as string] = tagProvenance(
        (existing[key] ?? {}) as DeepProvenance<any>,
        value as Partial<any>,
        source
      );
    } else {
      out[key as string] = source;
    }
  }

  return out as DeepProvenance<T>;
}

/**
 * Resolve a theme by merging layers in order:
 *   defaults → preset → template overrides → locale overrides
 *
 * Each layer is sparse (partial) — only the fields it defines are merged.
 * The returned provenance map tracks which layer each final leaf came from.
 *
 * @param presetTheme - The preset's theme (if a preset is referenced)
 * @param templateOverrides - The template's local overrides
 * @param localeOverrides - Optional locale-specific overrides
 * @param baseDefaults - The base defaults to start from (defaults to DEFAULT_RENDERER_THEME)
 */
export function resolveTheme(
  presetTheme?: Partial<ThemeOptions>,
  templateOverrides?: Partial<ThemeOptions>,
  localeOverrides?: Partial<ThemeOptions>,
  baseDefaults: ThemeOptions = DEFAULT_RENDERER_THEME
): ResolvedTheme {
  // Layer 1: defaults
  let resolved: ThemeOptions = { ...baseDefaults };
  let provenance = tagProvenance(
    {} as DeepProvenance<ThemeOptions>,
    baseDefaults,
    'defaults'
  );

  // Layer 2: preset
  const layer2 = mergeLayerWithProvenance(
    resolved,
    provenance,
    presetTheme,
    'preset'
  );
  resolved = layer2.result;
  provenance = layer2.provenance;

  // Layer 3: template overrides
  const layer3 = mergeLayerWithProvenance(
    resolved,
    provenance,
    templateOverrides,
    'template'
  );
  resolved = layer3.result;
  provenance = layer3.provenance;

  // Layer 4: locale overrides
  const layer4 = mergeLayerWithProvenance(
    resolved,
    provenance,
    localeOverrides,
    'locale'
  );
  resolved = layer4.result;
  provenance = layer4.provenance;

  return {
    resolved: resolved as ResolvedTheme['resolved'],
    provenance,
  };
}

/**
 * Resolve a TemplateThemeConfig into a final theme,
 * looking up the preset from the provided preset map.
 *
 * @param config - The template's theme config (may reference a preset)
 * @param getPresetTheme - A function that returns a preset's theme by id, or undefined
 * @param locale - Optional locale code to apply locale-specific overrides
 * @param baseDefaults - The base defaults to start from
 */
export function resolveTemplateTheme(
  config: TemplateThemeConfig,
  getPresetTheme: (id: string) => Partial<ThemeOptions> | undefined,
  locale?: string,
  baseDefaults?: ThemeOptions
): ResolvedTheme {
  const presetTheme = config.presetId
    ? getPresetTheme(config.presetId)
    : undefined;

  const localeOverrides =
    locale && config.localeOverrides?.[locale]
      ? config.localeOverrides[locale]
      : undefined;

  return resolveTheme(
    presetTheme,
    config.overrides,
    localeOverrides,
    baseDefaults
  );
}

/**
 * Migrate a legacy flat theme object to the new TemplateThemeConfig format.
 *
 * Old format: a complete EditorThemeOptions object (with container, body, etc.)
 * New format: { overrides: <the old object>, presetId?: string }
 *
 * If the input already looks like a TemplateThemeConfig, it's returned as-is.
 */
export function migrateLegacyTheme(
  theme: unknown
): TemplateThemeConfig {
  if (theme === null || theme === undefined) {
    return { overrides: {} };
  }

  if (typeof theme !== 'object') {
    return { overrides: {} };
  }

  // Already in new format?
  if ('overrides' in theme && typeof (theme as any).overrides === 'object') {
    return theme as TemplateThemeConfig;
  }

  // Legacy flat format — wrap it
  return {
    overrides: theme as Partial<EditorThemeOptions & RendererThemeOptions>,
  };
}

/**
 * Get the provenance source for a specific dotted path in the theme.
 * e.g. getProvenanceSource(provenance, 'container.backgroundColor')
 */
export function getProvenanceSource(
  provenance: DeepProvenance<any>,
  path: string
): ThemeValueSource | undefined {
  const parts = path.split('.');
  let current: any = provenance;

  for (const part of parts) {
    if (current === undefined || current === null) return undefined;
    current = current[part];
  }

  if (typeof current === 'string') return current as ThemeValueSource;
  return undefined;
}

/**
 * Strip a specific leaf from a sparse overrides object,
 * so that field falls back to the preset/default value.
 * Returns a new overrides object (does not mutate).
 */
export function removeOverride(
  overrides: Partial<ThemeOptions>,
  path: string
): Partial<ThemeOptions> {
  const parts = path.split('.');
  if (parts.length === 0) return overrides;

  const result = JSON.parse(JSON.stringify(overrides)) as Partial<ThemeOptions>;
  let current: any = result;

  for (let i = 0; i < parts.length - 1; i++) {
    if (current[parts[i]] === undefined) return result;
    current = current[parts[i]];
  }

  delete current[parts[parts.length - 1]];

  // Clean up empty parent objects
  for (let i = parts.length - 2; i >= 0; i--) {
    let parent: any = result;
    for (let j = 0; j < i; j++) {
      parent = parent[parts[j]];
    }
    if (
      parent[parts[i]] !== undefined &&
      typeof parent[parts[i]] === 'object' &&
      Object.keys(parent[parts[i]]).length === 0
    ) {
      delete parent[parts[i]];
    }
  }

  return result;
}
