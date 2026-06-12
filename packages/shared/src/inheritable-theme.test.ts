import {
  DEFAULT_RENDERER_THEME,
  normalizeInheritableTheme,
  parseInheritableTheme,
  resolveTheme,
  resolveThemeWithProvenance,
  serializeInheritableTheme,
  type InheritableTheme,
  type RendererThemeOptions,
} from './index';

describe('resolveTheme', () => {
  it('uses the default preset when nothing is provided', () => {
    const theme = resolveTheme(undefined);
    expect(theme.colors?.heading).toBe(DEFAULT_RENDERER_THEME.colors?.heading);
    expect(theme.container?.maxWidth).toBe('600px');
    // It must be a fresh object, never the default reference.
    expect(theme).not.toBe(DEFAULT_RENDERER_THEME);
    expect(theme.colors).not.toBe(DEFAULT_RENDERER_THEME.colors);
  });

  it('inherits every value from a non-default preset', () => {
    const theme = resolveTheme({ presetId: 'midnight' });
    expect(theme.colors?.heading).toBe('#F9FAFB');
    expect(theme.body?.backgroundColor).toBe('#0B1220');
    // fontSize is not customized by midnight, so it inherits the default.
    expect(theme.fontSize?.paragraph?.size).toBe('15px');
  });

  it('lets the compact preset override fontSize while keeping defaults elsewhere', () => {
    const theme = resolveTheme({ presetId: 'compact' });
    expect(theme.container?.maxWidth).toBe('480px');
    expect(theme.fontSize?.paragraph?.size).toBe('14px');
    expect(theme.colors?.heading).toBe('#111827');
  });

  it('applies template overrides on top of the preset', () => {
    const theme = resolveTheme({
      presetId: 'midnight',
      overrides: { colors: { heading: '#FF0000' } },
    });
    expect(theme.colors?.heading).toBe('#FF0000');
    // Untouched leaves still come from the preset.
    expect(theme.colors?.paragraph).toBe('#E5E7EB');
  });

  it('applies locale overrides only for the selected locale', () => {
    const input: InheritableTheme = {
      overrides: { colors: { heading: '#111111' } },
      locales: { fr: { colors: { heading: '#222222' } } },
    };
    expect(resolveTheme(input).colors?.heading).toBe('#111111');
    expect(resolveTheme(input, { locale: 'de' }).colors?.heading).toBe('#111111');
    expect(resolveTheme(input, { locale: 'fr' }).colors?.heading).toBe('#222222');
  });

  it('treats undefined as inherit and null as an explicit clear', () => {
    const inherited = resolveTheme({
      presetId: 'midnight',
      overrides: { colors: { heading: undefined } },
    });
    expect(inherited.colors?.heading).toBe('#F9FAFB');

    const cleared = resolveTheme({
      overrides: { font: null },
    });
    expect(cleared.font).toBeNull();
  });

  it('is equivalent for a legacy flat theme and an explicit default-preset override', () => {
    const flat: Partial<RendererThemeOptions> = {
      colors: { heading: '#0000FF' },
    };
    expect(resolveTheme(flat)).toEqual(
      resolveTheme({ presetId: 'default', overrides: flat })
    );
    expect(resolveTheme(flat).colors?.heading).toBe('#0000FF');
    // A value not touched by the flat theme still comes from the default.
    expect(resolveTheme(flat).colors?.paragraph).toBe('#374151');
  });
});

describe('resolveThemeWithProvenance', () => {
  it('attributes each leaf to its winning layer', () => {
    const { provenance } = resolveThemeWithProvenance({
      presetId: 'midnight',
      overrides: { colors: { heading: '#FF0000' } },
    });
    expect(provenance['colors.heading']).toBe('template');
    expect(provenance['colors.paragraph']).toBe('preset');
    expect(provenance['container.maxWidth']).toBe('preset');
  });

  it('falls back to the default layer for gaps in a partial inline preset', () => {
    const { provenance, theme } = resolveThemeWithProvenance({
      preset: { colors: { heading: '#ABCDEF' } } as RendererThemeOptions,
    });
    expect(provenance['colors.heading']).toBe('preset');
    expect(provenance['colors.paragraph']).toBe('default');
    expect(theme.colors?.paragraph).toBe('#374151');
  });

  it('flips a leaf back to preset when its override is removed', () => {
    const withOverride = resolveThemeWithProvenance({
      presetId: 'midnight',
      overrides: { link: { color: '#abcabc' } },
    });
    expect(withOverride.provenance['link.color']).toBe('template');

    const withoutOverride = resolveThemeWithProvenance({ presetId: 'midnight' });
    expect(withoutOverride.provenance['link.color']).toBe('preset');
  });

  it('marks a locale-overridden leaf as locale', () => {
    const { provenance } = resolveThemeWithProvenance(
      { locales: { fr: { link: { color: '#123456' } } } },
      { locale: 'fr' }
    );
    expect(provenance['link.color']).toBe('locale');
  });
});

describe('normalizeInheritableTheme', () => {
  it('defaults to the default preset when empty', () => {
    expect(normalizeInheritableTheme(undefined)).toEqual({ presetId: 'default' });
  });

  it('wraps a legacy flat theme as default-preset overrides', () => {
    expect(
      normalizeInheritableTheme({ colors: { heading: '#000000' } })
    ).toEqual({
      presetId: 'default',
      overrides: { colors: { heading: '#000000' } },
    });
  });

  it('keeps structural fields and omits presetId for an inline preset', () => {
    const inline = { colors: { heading: '#fff' } } as RendererThemeOptions;
    expect(normalizeInheritableTheme({ preset: inline })).toEqual({
      preset: inline,
    });
  });
});

describe('serialize/parse', () => {
  it('round-trips while preserving inheritance instead of flattening', () => {
    const theme: InheritableTheme = {
      presetId: 'midnight',
      overrides: { colors: { heading: '#FF0000' } },
      locales: { fr: { link: { color: '#0000FF' } } },
    };

    const serialized = serializeInheritableTheme(theme);
    // The resolved default paragraph color must not leak into the serialized form.
    expect(serialized).not.toContain('#374151');
    expect(parseInheritableTheme(serialized)).toEqual(theme);
  });

  it('migrates a serialized legacy flat theme', () => {
    const legacy = JSON.stringify({ colors: { heading: '#000000' } });
    expect(parseInheritableTheme(legacy)).toEqual({
      presetId: 'default',
      overrides: { colors: { heading: '#000000' } },
    });
  });

  it('accepts an already-parsed object', () => {
    expect(parseInheritableTheme({ presetId: 'compact' })).toEqual({
      presetId: 'compact',
    });
  });
});
