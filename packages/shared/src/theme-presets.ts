import type { ThemePreset, RendererThemeOptions, EditorThemeOptions } from './theme';
import { DEFAULT_FONT, DEFAULT_LINK_TEXT_COLOR, DEFAULT_RENDERER_THEME } from './theme';

// ─── Preset Registry ──────────────────────────────────────────────────────

const presets = new Map<string, ThemePreset>();

/**
 * Register a theme preset. Overwrites any existing preset with the same id.
 */
export function registerPreset(preset: ThemePreset): void {
  presets.set(preset.id, preset);
}

/**
 * Get a preset by id.
 */
export function getPreset(id: string): ThemePreset | undefined {
  return presets.get(id);
}

/**
 * Get a preset's theme by id. Convenience for use with resolveTemplateTheme.
 */
export function getPresetTheme(
  id: string
): Partial<EditorThemeOptions & RendererThemeOptions> | undefined {
  return presets.get(id)?.theme;
}

/**
 * List all registered presets.
 */
export function listPresets(): ThemePreset[] {
  return Array.from(presets.values());
}

/**
 * Remove a preset by id. Returns true if it existed.
 */
export function removePreset(id: string): boolean {
  return presets.delete(id);
}

// ─── Built-in Presets ─────────────────────────────────────────────────────

/**
 * "Maily Default" — wraps the standard DEFAULT_RENDERER_THEME.
 * Templates inheriting this get the same look as the renderer defaults.
 */
const MAILY_DEFAULT_PRESET: ThemePreset = {
  id: 'maily-default',
  name: 'Maily Default',
  description: 'The standard Maily email theme — clean white background, neutral text colors.',
  theme: { ...DEFAULT_RENDERER_THEME },
};

/**
 * "Maily Dark" — dark body/container with light text colors.
 * Good for dark-mode-first email designs.
 */
const MAILY_DARK_PRESET: ThemePreset = {
  id: 'maily-dark',
  name: 'Maily Dark',
  description: 'Dark background with light text — ideal for dark-mode email designs.',
  theme: {
    body: {
      backgroundColor: '#1a1a2e',
      paddingTop: '0px',
      paddingRight: '0px',
      paddingBottom: '0px',
      paddingLeft: '0px',
    },
    container: {
      backgroundColor: '#16213e',
      maxWidth: '600px',
      minWidth: '300px',
      paddingTop: '0.5rem',
      paddingRight: '0.5rem',
      paddingBottom: '0.5rem',
      paddingLeft: '0.5rem',
      borderRadius: '8px',
      borderWidth: '1px',
      borderColor: '#2a2a4a',
    },
    button: {
      backgroundColor: '#e94560',
      color: '#ffffff',
      paddingTop: '10px',
      paddingRight: '32px',
      paddingBottom: '10px',
      paddingLeft: '32px',
    },
    link: {
      color: '#64b5f6',
    },
    font: DEFAULT_FONT,
    colors: {
      heading: '#e0e0e0',
      paragraph: '#b0b0b0',
      horizontal: '#2a2a4a',
      footer: '#808080',
      blockquoteBorder: '#3a3a5a',
      codeBackground: '#2a2a4a',
      codeText: '#e0e0e0',
      linkCardTitle: '#e0e0e0',
      linkCardDescription: '#a0a0a0',
      linkCardBadgeText: '#1a1a2e',
      linkCardBadgeBackground: '#e94560',
      linkCardSubTitle: '#a0a0a0',
    },
    fontSize: {
      paragraph: {
        size: '15px',
        lineHeight: '26.25px',
      },
      footer: {
        size: '14px',
        lineHeight: '24px',
      },
    },
  },
};

/**
 * "Maily Minimal" — minimal chrome, generous whitespace, monochrome palette.
 */
const MAILY_MINIMAL_PRESET: ThemePreset = {
  id: 'maily-minimal',
  name: 'Maily Minimal',
  description: 'Minimal design with generous padding and a monochrome palette.',
  theme: {
    body: {
      backgroundColor: '#f9fafb',
      paddingTop: '24px',
      paddingRight: '24px',
      paddingBottom: '24px',
      paddingLeft: '24px',
    },
    container: {
      backgroundColor: '#ffffff',
      maxWidth: '580px',
      minWidth: '300px',
      paddingTop: '2rem',
      paddingRight: '2rem',
      paddingBottom: '2rem',
      paddingLeft: '2rem',
      borderRadius: '12px',
      borderWidth: '0px',
      borderColor: 'transparent',
    },
    button: {
      backgroundColor: '#111827',
      color: '#ffffff',
      paddingTop: '12px',
      paddingRight: '36px',
      paddingBottom: '12px',
      paddingLeft: '36px',
    },
    link: {
      color: '#2563eb',
    },
    font: DEFAULT_FONT,
    colors: {
      heading: '#111827',
      paragraph: '#4b5563',
      horizontal: '#e5e7eb',
      footer: '#9ca3af',
      blockquoteBorder: '#d1d5db',
      codeBackground: '#f3f4f6',
      codeText: '#111827',
      linkCardTitle: '#111827',
      linkCardDescription: '#6b7280',
      linkCardBadgeText: '#111827',
      linkCardBadgeBackground: '#dbeafe',
      linkCardSubTitle: '#6b7280',
    },
    fontSize: {
      paragraph: {
        size: '16px',
        lineHeight: '28px',
      },
      footer: {
        size: '13px',
        lineHeight: '22px',
      },
    },
  },
};

// Register built-in presets
registerPreset(MAILY_DEFAULT_PRESET);
registerPreset(MAILY_DARK_PRESET);
registerPreset(MAILY_MINIMAL_PRESET);
