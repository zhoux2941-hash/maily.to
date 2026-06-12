import {
  DEFAULT_EDITOR_THEME,
  DEFAULT_FONT,
  DEFAULT_RENDERER_THEME,
  type EditorThemeOptions,
  type RendererThemeOptions,
  type ThemePreset,
} from './theme';

/**
 * Simple recursive deep merge for plain objects.
 * Exported so the context layer can merge renderer themes.
 */
export function deepMergeThemes<T extends Record<string, any>>(
  target: T,
  source: Partial<T>
): T {
  const output = { ...target };
  for (const key of Object.keys(source) as (keyof T)[]) {
    const sv = source[key];
    const tv = target[key];
    if (
      sv !== null &&
      typeof sv === 'object' &&
      !Array.isArray(sv) &&
      tv !== null &&
      typeof tv === 'object' &&
      !Array.isArray(tv)
    ) {
      output[key] = deepMergeThemes(tv as any, sv as any);
    } else if (sv !== undefined) {
      (output as any)[key] = sv;
    }
  }
  return output;
}

/** @internal alias for use within this module */
const deepMerge = deepMergeThemes;

/**
 * Built-in theme presets
 */
export const BUILT_IN_PRESETS: ThemePreset[] = [
  {
    id: 'default',
    name: 'Default',
    editorTheme: { ...DEFAULT_EDITOR_THEME },
    rendererTheme: {
      colors: { ...DEFAULT_RENDERER_THEME.colors },
      fontSize: { ...DEFAULT_RENDERER_THEME.fontSize },
    },
    isBuiltIn: true,
  },
  {
    id: 'dark',
    name: 'Dark',
    editorTheme: {
      container: {
        backgroundColor: '#1a1a2e',
        maxWidth: '600px',
        minWidth: '300px',
        paddingTop: '8px',
        paddingRight: '8px',
        paddingBottom: '8px',
        paddingLeft: '8px',
        borderRadius: '8px',
        borderWidth: '1px',
        borderColor: '#2d2d44',
      },
      body: {
        backgroundColor: '#0f0f23',
        paddingTop: '16px',
        paddingRight: '16px',
        paddingBottom: '16px',
        paddingLeft: '16px',
      },
      button: {
        backgroundColor: '#4361ee',
        color: '#ffffff',
        paddingTop: '10px',
        paddingRight: '32px',
        paddingBottom: '10px',
        paddingLeft: '32px',
      },
      link: {
        color: '#7c8cf5',
      },
      font: DEFAULT_FONT,
    },
    rendererTheme: {
      colors: {
        heading: '#e2e8f0',
        paragraph: '#cbd5e1',
        horizontal: '#2d2d44',
        footer: '#94a3b8',
        blockquoteBorder: '#4361ee',
        codeBackground: '#1e1e3a',
        codeText: '#e2e8f0',
        linkCardTitle: '#e2e8f0',
        linkCardDescription: '#94a3b8',
        linkCardBadgeText: '#1a1a2e',
        linkCardBadgeBackground: '#fbbf24',
        linkCardSubTitle: '#94a3b8',
      },
      fontSize: {
        paragraph: { size: '15px', lineHeight: '26.25px' },
        footer: { size: '14px', lineHeight: '24px' },
      },
    },
    isBuiltIn: true,
  },
  {
    id: 'minimal',
    name: 'Minimal',
    editorTheme: {
      container: {
        backgroundColor: '#ffffff',
        maxWidth: '600px',
        minWidth: '300px',
        paddingTop: '0px',
        paddingRight: '0px',
        paddingBottom: '0px',
        paddingLeft: '0px',
        borderRadius: '0px',
        borderWidth: '1px',
        borderColor: '#e5e7eb',
      },
      body: {
        backgroundColor: '#f9fafb',
        paddingTop: '24px',
        paddingRight: '24px',
        paddingBottom: '24px',
        paddingLeft: '24px',
      },
      button: {
        backgroundColor: '#6b7280',
        color: '#ffffff',
        paddingTop: '10px',
        paddingRight: '32px',
        paddingBottom: '10px',
        paddingLeft: '32px',
      },
      link: {
        color: '#6b7280',
      },
      font: null,
    },
    rendererTheme: {
      colors: {
        heading: '#111827',
        paragraph: '#374151',
        horizontal: '#e5e7eb',
        footer: '#9ca3af',
        blockquoteBorder: '#d1d5db',
        codeBackground: '#f3f4f6',
        codeText: '#111827',
        linkCardTitle: '#111827',
        linkCardDescription: '#6b7280',
        linkCardBadgeText: '#111827',
        linkCardBadgeBackground: '#e5e7eb',
        linkCardSubTitle: '#6b7280',
      },
      fontSize: {
        paragraph: { size: '15px', lineHeight: '26.25px' },
        footer: { size: '14px', lineHeight: '24px' },
      },
    },
    isBuiltIn: true,
  },
  {
    id: 'bold',
    name: 'Bold',
    editorTheme: {
      container: {
        backgroundColor: '#ffffff',
        maxWidth: '600px',
        minWidth: '300px',
        paddingTop: '32px',
        paddingRight: '32px',
        paddingBottom: '32px',
        paddingLeft: '32px',
        borderRadius: '0px',
        borderWidth: '0px',
        borderColor: 'transparent',
      },
      body: {
        backgroundColor: '#fef2f2',
        paddingTop: '0px',
        paddingRight: '0px',
        paddingBottom: '0px',
        paddingLeft: '0px',
      },
      button: {
        backgroundColor: '#dc2626',
        color: '#ffffff',
        paddingTop: '14px',
        paddingRight: '40px',
        paddingBottom: '14px',
        paddingLeft: '40px',
      },
      link: {
        color: '#dc2626',
      },
      font: DEFAULT_FONT,
    },
    rendererTheme: {
      colors: {
        heading: '#991b1b',
        paragraph: '#374151',
        horizontal: '#fecaca',
        footer: '#6b7280',
        blockquoteBorder: '#dc2626',
        codeBackground: '#fef2f2',
        codeText: '#991b1b',
        linkCardTitle: '#991b1b',
        linkCardDescription: '#6b7280',
        linkCardBadgeText: '#ffffff',
        linkCardBadgeBackground: '#dc2626',
        linkCardSubTitle: '#6b7280',
      },
      fontSize: {
        paragraph: { size: '16px', lineHeight: '28px' },
        footer: { size: '14px', lineHeight: '24px' },
      },
    },
    isBuiltIn: true,
  },
  {
    id: 'newsletter',
    name: 'Newsletter',
    editorTheme: {
      container: {
        backgroundColor: '#fffbeb',
        maxWidth: '600px',
        minWidth: '300px',
        paddingTop: '24px',
        paddingRight: '24px',
        paddingBottom: '24px',
        paddingLeft: '24px',
        borderRadius: '0px',
        borderWidth: '0px',
        borderColor: 'transparent',
      },
      body: {
        backgroundColor: '#f5f0e8',
        paddingTop: '0px',
        paddingRight: '0px',
        paddingBottom: '0px',
        paddingLeft: '0px',
      },
      button: {
        backgroundColor: '#92400e',
        color: '#ffffff',
        paddingTop: '10px',
        paddingRight: '32px',
        paddingBottom: '10px',
        paddingLeft: '32px',
      },
      link: {
        color: '#92400e',
      },
      font: {
        fontFamily: 'Georgia',
        fallbackFontFamily: 'serif',
      },
    },
    rendererTheme: {
      colors: {
        heading: '#451a03',
        paragraph: '#44403c',
        horizontal: '#d6d3d1',
        footer: '#78716c',
        blockquoteBorder: '#d97706',
        codeBackground: '#fef3c7',
        codeText: '#92400e',
        linkCardTitle: '#451a03',
        linkCardDescription: '#78716c',
        linkCardBadgeText: '#ffffff',
        linkCardBadgeBackground: '#d97706',
        linkCardSubTitle: '#78716c',
      },
      fontSize: {
        paragraph: { size: '16px', lineHeight: '28px' },
        footer: { size: '14px', lineHeight: '24px' },
      },
    },
    isBuiltIn: true,
  },
];

/**
 * The default preset
 */
export const DEFAULT_PRESET: ThemePreset = BUILT_IN_PRESETS.find(
  (p) => p.id === 'default'
)!;

/**
 * Get a preset by its ID. Returns undefined if not found.
 */
export function getPresetById(
  id: string,
  userPresets: ThemePreset[] = []
): ThemePreset | undefined {
  return (
    BUILT_IN_PRESETS.find((p) => p.id === id) ||
    userPresets.find((p) => p.id === id)
  );
}

/**
 * Resolve a preset with optional overrides applied on top.
 * Returns a new preset object (does not mutate the original).
 */
export function resolvePreset(
  preset: ThemePreset,
  overrides?: {
    editorTheme?: Partial<EditorThemeOptions>;
    rendererTheme?: Partial<RendererThemeOptions>;
  }
): ThemePreset {
  if (!overrides) {
    return preset;
  }

  return {
    ...preset,
    editorTheme: overrides.editorTheme
      ? (deepMerge(
          preset.editorTheme,
          overrides.editorTheme
        ) as EditorThemeOptions)
      : preset.editorTheme,
    rendererTheme: overrides.rendererTheme
      ? (deepMerge(
          preset.rendererTheme || {},
          overrides.rendererTheme
        ) as Partial<RendererThemeOptions>)
      : preset.rendererTheme,
  };
}
