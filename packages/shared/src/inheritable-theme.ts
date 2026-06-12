import type { RendererThemeOptions } from './theme';
import { DEFAULT_RENDERER_THEME } from './theme';
import { DEFAULT_PRESET_ID, getThemePreset } from './theme-presets';

/**
 * Which layer a resolved value came from. The editor treats `default`/`preset` as
 * "inherited" and `template`/`locale` as a local override.
 */
export type ThemeLayerSource = 'default' | 'preset' | 'template' | 'locale';

/** A partial override applied at the template or locale layer. */
export type ThemeOverride = Partial<RendererThemeOptions>;

/**
 * A theme that inherits from a preset instead of being a flat set of values.
 * Resolution order is: preset (or inline `preset`) -> `overrides` -> `locales[locale]`.
 */
export interface InheritableTheme {
  /** Built-in preset id to inherit from. Omitted ⇒ the `default` preset. */
  presetId?: string;
  /** Inline preset; when present it is used instead of {@link presetId}. */
  preset?: RendererThemeOptions;
  /** Template-local overrides applied on top of the preset. */
  overrides?: ThemeOverride;
  /** Optional per-locale overrides applied on top of the template overrides. */
  locales?: Record<string, ThemeOverride>;
}

/** Map of dot-separated leaf path (e.g. `container.backgroundColor`) to its source. */
export type ThemeProvenance = Record<string, ThemeLayerSource>;

type ThemeInput = InheritableTheme | ThemeOverride | undefined | null;

const INHERITABLE_KEYS = ['presetId', 'preset', 'overrides', 'locales'] as const;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' && value !== null && !Array.isArray(value)
  );
}

/**
 * An input is treated as an {@link InheritableTheme} when it carries any of the
 * structural keys. Anything else is a legacy flat theme. None of the structural
 * keys are valid theme keys, so this discrimination is unambiguous.
 */
function isInheritableShape(value: unknown): value is InheritableTheme {
  return isPlainObject(value) && INHERITABLE_KEYS.some((key) => key in value);
}

/**
 * Coerce any accepted input into a canonical {@link InheritableTheme}. Legacy flat
 * themes become template `overrides` on the `default` preset, which preserves the
 * previous behaviour for templates that have no preset reference.
 */
export function normalizeInheritableTheme(input: ThemeInput): InheritableTheme {
  if (input == null) {
    return { presetId: DEFAULT_PRESET_ID };
  }

  if (isInheritableShape(input)) {
    const normalized: InheritableTheme = {};
    // Only pin a presetId when there is no inline preset to inherit from.
    const presetId = input.presetId ?? (input.preset ? undefined : DEFAULT_PRESET_ID);
    if (presetId !== undefined) {
      normalized.presetId = presetId;
    }
    if (input.preset !== undefined) {
      normalized.preset = input.preset;
    }
    if (input.overrides !== undefined) {
      normalized.overrides = input.overrides;
    }
    if (input.locales !== undefined) {
      normalized.locales = input.locales;
    }
    return normalized;
  }

  return { presetId: DEFAULT_PRESET_ID, overrides: input as ThemeOverride };
}

interface ThemeLayer {
  source: ThemeLayerSource;
  value: unknown;
}

function deleteChildProvenance(provenance: ThemeProvenance, path: string): void {
  const childPrefix = `${path}.`;
  for (const key of Object.keys(provenance)) {
    if (key.startsWith(childPrefix)) {
      delete provenance[key];
    }
  }
}

function applyLayer(
  target: Record<string, unknown>,
  source: Record<string, unknown>,
  layerSource: ThemeLayerSource,
  prefix: string,
  provenance: ThemeProvenance
): void {
  for (const key of Object.keys(source)) {
    const value = source[key];
    const path = prefix ? `${prefix}.${key}` : key;

    // `undefined` means "inherit": leave whatever earlier layers contributed.
    if (value === undefined) {
      continue;
    }

    if (isPlainObject(value)) {
      if (!isPlainObject(target[key])) {
        target[key] = {};
      }
      // Descending into an object: this path is no longer a leaf.
      delete provenance[path];
      applyLayer(
        target[key] as Record<string, unknown>,
        value,
        layerSource,
        path,
        provenance
      );
      continue;
    }

    // Leaf (primitive, array, or explicit `null` clear).
    target[key] = Array.isArray(value) ? [...value] : value;
    provenance[path] = layerSource;
    deleteChildProvenance(provenance, path);
  }
}

/**
 * Deep-merge an ordered list of layers into a fresh object, recording the winning
 * layer for every leaf. Later layers win; `undefined` inherits and `null` clears.
 */
function mergeLayers(layers: ThemeLayer[]): {
  value: Record<string, unknown>;
  provenance: ThemeProvenance;
} {
  const value: Record<string, unknown> = {};
  const provenance: ThemeProvenance = {};

  for (const layer of layers) {
    if (isPlainObject(layer.value)) {
      applyLayer(value, layer.value, layer.source, '', provenance);
    }
  }

  return { value, provenance };
}

function buildLayers(input: ThemeInput, locale?: string): ThemeLayer[] {
  const theme = normalizeInheritableTheme(input);
  const presetTheme = theme.preset ?? getThemePreset(theme.presetId);

  const layers: ThemeLayer[] = [
    { source: 'default', value: DEFAULT_RENDERER_THEME },
    { source: 'preset', value: presetTheme },
    { source: 'template', value: theme.overrides },
  ];

  if (locale && theme.locales?.[locale]) {
    layers.push({ source: 'locale', value: theme.locales[locale] });
  }

  return layers;
}

/**
 * Resolve an inheritable (or legacy flat) theme into a single flat theme together
 * with per-leaf provenance. This is the one merge point used by render, preview,
 * send, and the editor.
 */
export function resolveThemeWithProvenance(
  input: ThemeInput,
  opts?: { locale?: string }
): { theme: RendererThemeOptions; provenance: ThemeProvenance } {
  const { value, provenance } = mergeLayers(buildLayers(input, opts?.locale));
  return { theme: value as RendererThemeOptions, provenance };
}

/**
 * Resolve an inheritable (or legacy flat) theme into a single flat theme.
 * @param input - An {@link InheritableTheme}, a legacy flat theme, or nothing.
 * @param opts - Optional locale to apply the matching locale overrides.
 */
export function resolveTheme(
  input: ThemeInput,
  opts?: { locale?: string }
): RendererThemeOptions {
  return resolveThemeWithProvenance(input, opts).theme;
}

/**
 * Serialize an inheritable theme while preserving its inheritance structure
 * (preset reference + overrides), rather than flattening to resolved values.
 */
export function serializeInheritableTheme(theme: InheritableTheme): string {
  return JSON.stringify(normalizeInheritableTheme(theme));
}

/**
 * Parse a serialized theme back into an {@link InheritableTheme}. Accepts a JSON
 * string or an already-parsed value, and migrates legacy flat themes.
 */
export function parseInheritableTheme(raw: unknown): InheritableTheme {
  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = undefined;
    }
  }
  return normalizeInheritableTheme(parsed as ThemeInput);
}
