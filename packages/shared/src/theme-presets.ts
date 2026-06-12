import { DEFAULT_RENDERER_THEME, type RendererThemeOptions } from './theme';

/**
 * A named, fully-specified theme that templates can inherit from. Presets are the
 * top of the inheritance chain (preset -> template overrides -> locale overrides).
 */
export interface ThemePresetDefinition {
  id: string;
  name: string;
  theme: RendererThemeOptions;
}

/**
 * The preset that is used when a template does not reference one. This keeps old
 * templates (no preset reference) rendering exactly as they did before, because
 * the `default` preset is the previous {@link DEFAULT_RENDERER_THEME}.
 */
export const DEFAULT_PRESET_ID = 'default';

/**
 * A dark preset, useful to demonstrate that switching a preset changes every
 * inherited value while template-local overrides stay on top.
 */
const MIDNIGHT_PRESET: RendererThemeOptions = {
  ...DEFAULT_RENDERER_THEME,
  colors: {
    ...DEFAULT_RENDERER_THEME.colors,
    heading: '#F9FAFB',
    paragraph: '#E5E7EB',
    horizontal: '#1F2937',
    footer: '#9CA3AF',
    blockquoteBorder: '#374151',
    codeBackground: '#1F2937',
    codeText: '#F9FAFB',
  },
  container: {
    ...DEFAULT_RENDERER_THEME.container,
    backgroundColor: '#0B1220',
    borderColor: '#1F2937',
  },
  body: {
    ...DEFAULT_RENDERER_THEME.body,
    backgroundColor: '#0B1220',
  },
  button: {
    ...DEFAULT_RENDERER_THEME.button,
    backgroundColor: '#6366F1',
    color: '#FFFFFF',
  },
  link: {
    ...DEFAULT_RENDERER_THEME.link,
    color: '#93C5FD',
  },
};

/**
 * A tighter preset (narrower container, smaller type). Also demonstrates
 * inheritance of `fontSize`, which only exists on the renderer theme.
 */
const COMPACT_PRESET: RendererThemeOptions = {
  ...DEFAULT_RENDERER_THEME,
  container: {
    ...DEFAULT_RENDERER_THEME.container,
    maxWidth: '480px',
    paddingTop: '0px',
    paddingRight: '0px',
    paddingBottom: '0px',
    paddingLeft: '0px',
  },
  fontSize: {
    paragraph: { size: '14px', lineHeight: '22px' },
    footer: { size: '12px', lineHeight: '18px' },
  },
};

/**
 * The registry of built-in presets. `default` reuses the existing default theme
 * so behaviour is unchanged when no preset is referenced.
 */
export const BUILTIN_THEME_PRESETS: Record<string, ThemePresetDefinition> = {
  [DEFAULT_PRESET_ID]: {
    id: DEFAULT_PRESET_ID,
    name: 'Default',
    theme: DEFAULT_RENDERER_THEME,
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight',
    theme: MIDNIGHT_PRESET,
  },
  compact: {
    id: 'compact',
    name: 'Compact',
    theme: COMPACT_PRESET,
  },
};

/**
 * Resolve a preset id to its full theme, falling back to the `default` preset
 * for unknown or missing ids.
 * @param id - The preset id to look up.
 * @returns The full {@link RendererThemeOptions} for the preset.
 */
export function getThemePreset(id?: string): RendererThemeOptions {
  return (
    BUILTIN_THEME_PRESETS[id ?? DEFAULT_PRESET_ID]?.theme ??
    BUILTIN_THEME_PRESETS[DEFAULT_PRESET_ID].theme
  );
}
