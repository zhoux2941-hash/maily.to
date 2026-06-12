import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Editor } from '@maily-to/core';
import { cn } from '~/lib/classname';
import defaultEmailJSON from '~/lib/default-editor-json.json';
import {
  ALargeSmallIcon,
  AlignHorizontalSpaceAroundIcon,
  AlignVerticalSpaceAroundIcon,
  EyeIcon,
  Loader2Icon,
  MenuIcon,
  PaletteIcon,
  RectangleHorizontalIcon,
  RotateCwIcon,
  SquareRoundCornerIcon,
  type LucideIcon,
} from 'lucide-react';
import { ColorPicker } from '~/components/skeleton/color-picker';
import { HexColorInput } from 'react-colorful';
import { SelectNative } from '~/components/skeleton/select-native';
import {
  allowedFallbackFonts,
  BUILTIN_THEME_PRESETS,
  DEFAULT_FONT,
  DEFAULT_PRESET_ID,
  getMailyCssVariables,
  loadFont,
  parseInheritableTheme,
  resolveThemeWithProvenance,
  serializeInheritableTheme,
  type FallbackFont,
  type FontFormat,
  type InheritableTheme,
  type RendererThemeOptions,
  type ThemeLayerSource,
  type ThemeProvenance,
} from '@maily-to/shared';
import type { Editor as TiptapEditor } from '@tiptap/core';
import { useMutation } from '@tanstack/react-query';
import { httpPost } from '~/lib/http';
import { toast } from 'sonner';
import type { Route } from './+types/_skeleton.[_p].editor';
import { Base64 } from 'js-base64';

const THEME_KEY = 't';

export function clientLoader(args: Route.ClientLoaderArgs) {
  const searchParams = new URL(args.request.url).searchParams;
  const raw = searchParams.get(THEME_KEY);
  // `parseInheritableTheme` accepts a JSON string and migrates legacy flat themes,
  // so an old `?t=` payload (a flat theme) still loads as overrides on the default preset.
  const theme: InheritableTheme = raw
    ? parseInheritableTheme(Base64.decode(raw))
    : { presetId: DEFAULT_PRESET_ID };

  // Preload the resolved web font (if any) before first paint.
  const { theme: resolved } = resolveThemeWithProvenance(theme);
  if (resolved.font?.webFont) {
    loadFont(resolved.font);
  }

  return { theme };
}

/** Deep-set a dot-path leaf into the overrides object, creating parents as needed. */
function deepSet(obj: Record<string, any>, path: string, value: unknown) {
  const keys = path.split('.');
  let cur = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i];
    if (typeof cur[key] !== 'object' || cur[key] === null) {
      cur[key] = {};
    }
    cur = cur[key];
  }
  cur[keys[keys.length - 1]] = value;
}

/** Deep-delete a dot-path leaf and prune any parents left empty. */
function deepDelete(obj: Record<string, any>, path: string) {
  const keys = path.split('.');
  const parents: Array<[Record<string, any>, string]> = [];
  let cur = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i];
    if (typeof cur[key] !== 'object' || cur[key] === null) {
      return;
    }
    parents.push([cur, key]);
    cur = cur[key];
  }
  delete cur[keys[keys.length - 1]];
  for (let i = parents.length - 1; i >= 0; i--) {
    const [parent, key] = parents[i];
    if (
      parent[key] &&
      typeof parent[key] === 'object' &&
      Object.keys(parent[key]).length === 0
    ) {
      delete parent[key];
    } else {
      break;
    }
  }
}

/**
 * The provenance for a control's path: the exact leaf if present, otherwise the
 * "most custom" source among its children (so a subtree like `font` reports
 * "Custom" when any of its leaves is overridden).
 */
function sourceForPath(
  provenance: ThemeProvenance,
  path: string
): ThemeLayerSource | undefined {
  if (provenance[path]) {
    return provenance[path];
  }
  const prefix = `${path}.`;
  let fallback: ThemeLayerSource | undefined;
  for (const [key, source] of Object.entries(provenance)) {
    if (!key.startsWith(prefix)) {
      continue;
    }
    if (source === 'template' || source === 'locale') {
      return source;
    }
    fallback = source;
  }
  return fallback;
}

/** Provenance across several paths (for controls that write multiple leaves). */
function sourceForAny(
  provenance: ThemeProvenance,
  paths: string[]
): ThemeLayerSource | undefined {
  let fallback: ThemeLayerSource | undefined;
  for (const path of paths) {
    const source = sourceForPath(provenance, path);
    if (source === 'template' || source === 'locale') {
      return source;
    }
    if (source) {
      fallback = source;
    }
  }
  return fallback;
}

type SettingsProps = {
  resolved: RendererThemeOptions;
  provenance: ThemeProvenance;
  setOverride: (updates: Record<string, unknown>) => void;
  resetOverride: (...paths: string[]) => void;
};

export default function SkeletonEditor(props: Route.ComponentProps) {
  const { loaderData } = props;
  const [theme, setTheme] = useState<InheritableTheme>(loaderData.theme);
  const editorRef = useRef<TiptapEditor | null>(null);

  const { theme: resolved, provenance } = useMemo(
    () => resolveThemeWithProvenance(theme),
    [theme]
  );

  useEffect(() => {
    // Serialize the structured theme (preset + overrides), not the resolved values,
    // so the shareable URL preserves inheritance instead of flattening to dead values.
    const base64 = Base64.encodeURI(serializeInheritableTheme(theme));
    window.history.replaceState(
      {},
      '',
      `?${THEME_KEY}=${encodeURIComponent(base64)}`
    );
  }, [theme]);

  const setOverride = (updates: Record<string, unknown>) => {
    setTheme((prev) => {
      const overrides: Record<string, any> = structuredClone(
        prev.overrides ?? {}
      );
      for (const [path, value] of Object.entries(updates)) {
        deepSet(overrides, path, value);
      }
      return { ...prev, overrides } as InheritableTheme;
    });
  };

  const resetOverride = (...paths: string[]) => {
    setTheme((prev) => {
      const overrides: Record<string, any> = structuredClone(
        prev.overrides ?? {}
      );
      for (const path of paths) {
        deepDelete(overrides, path);
      }
      return {
        ...prev,
        overrides: Object.keys(overrides).length > 0 ? overrides : undefined,
      } as InheritableTheme;
    });
  };

  const settingsProps: SettingsProps = {
    resolved,
    provenance,
    setOverride,
    resetOverride,
  };

  const { mutateAsync: previewEmail, isPending } = useMutation({
    mutationFn: async () => {
      const json = editorRef.current?.getJSON();
      return httpPost<{ html: string }>('/api/v1/emails/preview', {
        content: JSON.stringify(json),
        // Send the structured theme; the endpoint resolves it server-side.
        theme,
      });
    },
    onSuccess: (data) => {
      const newWindow = window.open('about:blank', '_blank');
      newWindow?.focus();

      const newDoc = newWindow?.document;
      if (!newDoc) {
        toast.error('Something went wrong.');
        return;
      }

      const html = new DOMParser().parseFromString(data?.html, 'text/html');

      newDoc.open();
      newDoc.write(html.documentElement.outerHTML);
      newDoc.close();
    },
    onError: (error) => {
      toast.error(error?.message || 'Failed to preview email');
    },
  });

  return (
    <div
      className="flex h-screen w-screen"
      style={getMailyCssVariables(resolved)}
    >
      <div className="grow">
        <div className="flex items-center border-b px-10 py-4">
          <button
            className="flex items-center gap-2 rounded-lg bg-black p-2 px-4 pr-5 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isPending}
            onClick={() => {
              previewEmail();
            }}
          >
            {isPending && <Loader2Icon className="size-4 animate-spin" />}
            {!isPending && <EyeIcon className="size-4" />}
            Preview
          </button>
        </div>
        <div className="px-10 py-6">
          <Suspense>
            <Editor
              config={{
                hasMenuBar: false,
                wrapClassName: cn(
                  'editor-wrap w-full bg-[var(--mly-body-background-color)] px-[var(--mly-body-padding-left)] py-[var(--mly-body-padding-top)] [font-family:var(--mly-font)]'
                ),
                bodyClassName:
                  'editor-body bg-transparent! !mt-0 !border-0 !p-0 w-full',
                contentClassName: `editor-content mx-auto max-w-[var(--mly-container-max-width)]! bg-[var(--mly-container-background-color)] px-[var(--mly-container-padding-left)]! py-[var(--mly-container-padding-top)]! rounded-[var(--mly-container-border-radius)]! [border-width:var(--mly-container-border-width)]! [border-color:var(--mly-container-border-color)]!`,
                toolbarClassName: 'flex-wrap !items-start',
                spellCheck: false,
                autofocus: 'end',
                immediatelyRender: false,
              }}
              contentJson={defaultEmailJSON}
              onCreate={(editor) => {
                editorRef.current = editor;
              }}
              onUpdate={(editor) => {
                editorRef.current = editor;
              }}
            />
          </Suspense>
        </div>
      </div>
      <div className="w-xs space-y-10 border-l border-gray-200 px-6 pt-20">
        <PresetSettings
          presetId={theme.presetId ?? DEFAULT_PRESET_ID}
          setPresetId={(presetId) =>
            setTheme((prev) => ({ ...prev, presetId }))
          }
        />

        <TypographySettings {...settingsProps} />

        <LayoutSettings {...settingsProps} />

        <ButtonSettings {...settingsProps} />

        <LinkSettings {...settingsProps} />
      </div>
    </div>
  );
}

function Provenance(props: {
  source?: ThemeLayerSource;
  onReset?: () => void;
}) {
  const { source, onReset } = props;
  const isCustom = source === 'template' || source === 'locale';

  if (!isCustom) {
    return (
      <span className="text-[10px] font-medium uppercase tracking-wide text-gray-400">
        Preset
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onReset}
      className="text-[10px] font-medium uppercase tracking-wide text-indigo-600 hover:text-indigo-800"
    >
      Custom · Reset
    </button>
  );
}

type SettingRowProps = {
  label: string;
  source?: ThemeLayerSource;
  onReset?: () => void;
  children: ReactNode;
};

function SettingRow(props: SettingRowProps) {
  const { label, source, onReset, children } = props;

  return (
    <div className="flex items-center gap-2">
      <div className="w-25 shrink-0 grow">
        <label className="block text-sm">{label}</label>
        <Provenance source={source} onReset={onReset} />
      </div>
      {children}
    </div>
  );
}

type PresetSettingsProps = {
  presetId: string;
  setPresetId: (presetId: string) => void;
};

function PresetSettings(props: PresetSettingsProps) {
  const { presetId, setPresetId } = props;

  return (
    <div>
      <h3 className="text-sm font-medium">Preset</h3>

      <div className="mt-2">
        <Select
          icon={PaletteIcon}
          value={presetId}
          onChange={setPresetId}
          options={Object.values(BUILTIN_THEME_PRESETS).map((preset) => ({
            value: preset.id,
            label: preset.name,
          }))}
        />
      </div>
    </div>
  );
}

const loadedFonts: Set<string> = new Set();

function TypographySettings(props: SettingsProps) {
  const { resolved, provenance, setOverride, resetOverride } = props;
  const fontTheme = resolved.font;

  const fonts: {
    fontFamily: string;
    webFont: {
      url: string;
      format: FontFormat;
    };
  }[] = [
    {
      fontFamily: 'Inter',
      webFont: {
        url: 'https://cdn.jsdelivr.net/fontsource/fonts/inter:vf@latest/latin-wght-normal.woff2',
        format: 'woff2',
      },
    },
    {
      fontFamily: 'Roboto',
      webFont: {
        url: 'https://cdn.jsdelivr.net/fontsource/fonts/roboto:vf@latest/latin-wght-normal.woff2',
        format: 'woff2',
      },
    },
    {
      fontFamily: 'Open Sans',
      webFont: {
        url: 'https://cdn.jsdelivr.net/fontsource/fonts/open-sans:vf@latest/latin-wght-normal.woff2',
        format: 'woff2',
      },
    },
    {
      fontFamily: 'Lato',
      webFont: {
        url: 'https://cdn.jsdelivr.net/fontsource/fonts/lato@latest/latin-400-normal.woff2',
        format: 'woff2',
      },
    },
    {
      fontFamily: 'Montserrat',
      webFont: {
        url: 'https://cdn.jsdelivr.net/fontsource/fonts/montserrat:vf@latest/latin-wght-normal.woff2',
        format: 'woff2',
      },
    },
    {
      fontFamily: 'Poppins',
      webFont: {
        url: 'https://cdn.jsdelivr.net/fontsource/fonts/poppins@latest/latin-400-normal.woff2',
        format: 'woff2',
      },
    },
    {
      fontFamily: 'Raleway',
      webFont: {
        url: 'https://cdn.jsdelivr.net/fontsource/fonts/raleway:vf@latest/latin-wght-normal.woff2',
        format: 'woff2',
      },
    },
    {
      fontFamily: 'Ubuntu',
      webFont: {
        url: 'https://cdn.jsdelivr.net/fontsource/fonts/ubuntu@latest/latin-400-normal.woff2',
        format: 'woff2',
      },
    },
  ];

  const fontSource = sourceForPath(provenance, 'font');

  return (
    <div>
      <h3 className="text-sm font-medium">Typography</h3>

      <div className="mt-2 space-y-2">
        <SettingRow
          label="Font"
          source={fontSource}
          onReset={() => resetOverride('font')}
        >
          <Select
            icon={ALargeSmallIcon}
            value={fontTheme?.fontFamily ?? 'Default'}
            onChange={async (value) => {
              if (value === 'Default') {
                // "Default" means inherit from the preset, i.e. drop the override.
                resetOverride('font');
              } else {
                const font = fonts.find((font) => font.fontFamily === value);
                if (!font) {
                  return;
                }

                const newFont = {
                  fontFamily: value,
                  fallbackFontFamily:
                    fontTheme?.fallbackFontFamily ??
                    DEFAULT_FONT.fallbackFontFamily,
                  webFont: font.webFont,
                };

                const key = JSON.stringify(newFont);
                if (!loadedFonts.has(key)) {
                  loadedFonts.add(key);
                  loadFont(newFont);
                }

                setOverride({ font: newFont });
              }
            }}
            options={[
              { value: 'Default', label: 'Default' },
              ...fonts.map((font) => ({
                value: font.fontFamily,
                label: font.fontFamily,
              })),
            ]}
          />
        </SettingRow>

        {fontTheme?.fontFamily && (
          <SettingRow
            label="Fallback"
            source={fontSource}
            onReset={() => resetOverride('font')}
          >
            <Select
              icon={RotateCwIcon}
              value={fontTheme?.fallbackFontFamily ?? ''}
              onChange={(value) =>
                setOverride({
                  font: {
                    fontFamily:
                      fontTheme?.fontFamily ?? DEFAULT_FONT.fontFamily,
                    fallbackFontFamily: value as FallbackFont,
                    webFont: fontTheme?.webFont,
                  },
                })
              }
              options={allowedFallbackFonts.map((font) => ({
                value: font,
                label: font,
              }))}
            />
          </SettingRow>
        )}
      </div>
    </div>
  );
}

function LayoutSettings(props: SettingsProps) {
  const { resolved, provenance, setOverride, resetOverride } = props;
  const containerTheme = resolved.container;
  const bodyTheme = resolved.body;

  const bodyPaddingTop = parseInt(String(bodyTheme?.paddingTop ?? '0'));
  const bodyPaddingRight = parseInt(String(bodyTheme?.paddingRight ?? '0'));

  const paddingTop = parseInt(String(containerTheme?.paddingTop ?? '0'));
  const paddingRight = parseInt(String(containerTheme?.paddingRight ?? '0'));

  const borderRadius = parseInt(String(containerTheme?.borderRadius ?? '0'));
  const borderWidth = parseInt(String(containerTheme?.borderWidth ?? '0'));

  const containerPaddingPaths = [
    'container.paddingTop',
    'container.paddingBottom',
    'container.paddingLeft',
    'container.paddingRight',
  ];
  const bodyPaddingPaths = [
    'body.paddingTop',
    'body.paddingBottom',
    'body.paddingLeft',
    'body.paddingRight',
  ];

  return (
    <div>
      <h3 className="text-sm font-medium">Layout</h3>

      <div className="mt-2 space-y-2">
        <SettingRow
          label="Body"
          source={sourceForPath(provenance, 'body.backgroundColor')}
          onReset={() => resetOverride('body.backgroundColor')}
        >
          <ColorInput
            value={bodyTheme?.backgroundColor ?? '#000000'}
            onChange={(value) =>
              setOverride({ 'body.backgroundColor': value })
            }
          />
        </SettingRow>
        <SettingRow
          label="Padding"
          source={sourceForAny(provenance, containerPaddingPaths)}
          onReset={() => resetOverride(...containerPaddingPaths)}
        >
          <div className="grid grid-cols-2 gap-2">
            <NumberInput
              value={paddingTop}
              onChange={(value) => {
                const padding = `${value}px`;
                setOverride({
                  'container.paddingTop': padding,
                  'container.paddingBottom': padding,
                });
              }}
              icon={AlignVerticalSpaceAroundIcon}
            />
            <NumberInput
              value={paddingRight}
              onChange={(value) => {
                const padding = `${value}px`;
                setOverride({
                  'container.paddingRight': padding,
                  'container.paddingLeft': padding,
                });
              }}
              icon={AlignHorizontalSpaceAroundIcon}
            />
          </div>
        </SettingRow>
        <SettingRow
          label="Gutter"
          source={sourceForAny(provenance, bodyPaddingPaths)}
          onReset={() => resetOverride(...bodyPaddingPaths)}
        >
          <div className="grid grid-cols-2 gap-2">
            <NumberInput
              value={bodyPaddingTop}
              onChange={(value) => {
                const padding = `${value}px`;
                setOverride({
                  'body.paddingTop': padding,
                  'body.paddingBottom': padding,
                });
              }}
              icon={AlignVerticalSpaceAroundIcon}
            />
            <NumberInput
              value={bodyPaddingRight}
              onChange={(value) => {
                const padding = `${value}px`;
                setOverride({
                  'body.paddingRight': padding,
                  'body.paddingLeft': padding,
                });
              }}
              icon={AlignHorizontalSpaceAroundIcon}
            />
          </div>
        </SettingRow>

        <SettingRow
          label="Container"
          source={sourceForPath(provenance, 'container.backgroundColor')}
          onReset={() => resetOverride('container.backgroundColor')}
        >
          <ColorInput
            value={containerTheme?.backgroundColor ?? '#000000'}
            onChange={(value) =>
              setOverride({ 'container.backgroundColor': value })
            }
          />
        </SettingRow>

        <SettingRow
          label="Radius"
          source={sourceForPath(provenance, 'container.borderRadius')}
          onReset={() => resetOverride('container.borderRadius')}
        >
          <NumberInput
            value={borderRadius}
            onChange={(value) =>
              setOverride({ 'container.borderRadius': `${value}px` })
            }
            icon={SquareRoundCornerIcon}
          />
        </SettingRow>
        <SettingRow
          label="Border Width"
          source={sourceForPath(provenance, 'container.borderWidth')}
          onReset={() => resetOverride('container.borderWidth')}
        >
          <NumberInput
            value={borderWidth}
            onChange={(value) =>
              setOverride({ 'container.borderWidth': `${value}px` })
            }
            icon={MenuIcon}
          />
        </SettingRow>
        <SettingRow
          label="Border Color"
          source={sourceForPath(provenance, 'container.borderColor')}
          onReset={() => resetOverride('container.borderColor')}
        >
          <ColorInput
            value={containerTheme?.borderColor ?? '#000000'}
            onChange={(value) =>
              setOverride({ 'container.borderColor': value })
            }
          />
        </SettingRow>
      </div>
    </div>
  );
}

function ButtonSettings(props: SettingsProps) {
  const { resolved, provenance, setOverride, resetOverride } = props;
  const buttonTheme = resolved.button;

  const sizes: Record<string, { paddingX: number; paddingY: number }> = useMemo(
    () => ({
      small: {
        paddingX: 24,
        paddingY: 6,
      },
      medium: {
        paddingX: 32,
        paddingY: 10,
      },
      large: {
        paddingX: 40,
        paddingY: 14,
      },
    }),
    []
  );

  const size = useMemo(() => {
    const { paddingRight, paddingTop } = buttonTheme ?? {};

    return Object.entries(sizes).find(([, { paddingX, paddingY }]) => {
      return (
        parseInt(String(paddingRight ?? '0')) === paddingX &&
        parseInt(String(paddingTop ?? '0')) === paddingY
      );
    })?.[0];
  }, [buttonTheme, sizes]);

  const buttonPaddingPaths = [
    'button.paddingTop',
    'button.paddingBottom',
    'button.paddingLeft',
    'button.paddingRight',
  ];

  return (
    <div>
      <h3 className="text-sm font-medium">Button</h3>

      <div className="mt-2 space-y-2">
        <SettingRow
          label="Background"
          source={sourceForPath(provenance, 'button.backgroundColor')}
          onReset={() => resetOverride('button.backgroundColor')}
        >
          <ColorInput
            value={buttonTheme?.backgroundColor ?? '#000000'}
            onChange={(value) =>
              setOverride({ 'button.backgroundColor': value })
            }
          />
        </SettingRow>
        <SettingRow
          label="Text"
          source={sourceForPath(provenance, 'button.color')}
          onReset={() => resetOverride('button.color')}
        >
          <ColorInput
            value={buttonTheme?.color ?? '#000000'}
            onChange={(value) => setOverride({ 'button.color': value })}
          />
        </SettingRow>
        <SettingRow
          label="Size"
          source={sourceForAny(provenance, buttonPaddingPaths)}
          onReset={() => resetOverride(...buttonPaddingPaths)}
        >
          <Select
            icon={RectangleHorizontalIcon}
            value={size ?? 'medium'}
            onChange={(value) => {
              setOverride({
                'button.paddingTop': `${sizes[value].paddingY}px`,
                'button.paddingRight': `${sizes[value].paddingX}px`,
                'button.paddingBottom': `${sizes[value].paddingY}px`,
                'button.paddingLeft': `${sizes[value].paddingX}px`,
              });
            }}
            options={[
              { value: 'small', label: 'Small' },
              { value: 'medium', label: 'Medium' },
              { value: 'large', label: 'Large' },
            ]}
          />
        </SettingRow>
      </div>
    </div>
  );
}

function LinkSettings(props: SettingsProps) {
  const { resolved, provenance, setOverride, resetOverride } = props;
  const linkTheme = resolved.link;

  return (
    <div>
      <h3 className="text-sm font-medium">Link</h3>

      <div className="mt-2 space-y-2">
        <SettingRow
          label="Color"
          source={sourceForPath(provenance, 'link.color')}
          onReset={() => resetOverride('link.color')}
        >
          <ColorInput
            value={linkTheme?.color ?? '#000000'}
            onChange={(value) => setOverride({ 'link.color': value })}
          />
        </SettingRow>
      </div>
    </div>
  );
}

type NumberInputProps = {
  value: number;
  onChange: (value: number) => void;
  icon?: LucideIcon;
  className?: string;
};

function NumberInput(props: NumberInputProps) {
  const { value, onChange, icon: Icon, className } = props;

  return (
    <div className="relative max-w-full">
      <div className="pointer-events-none absolute inset-y-0 left-1 flex items-center justify-center px-2">
        {Icon && <Icon className="size-3.5 text-gray-500" />}
      </div>
      <input
        type="number"
        className={cn(
          'hide-number-controls w-full appearance-none rounded-md border border-gray-200 py-1 pl-8 pr-2 text-sm hover:border-gray-300 focus:outline-none',
          className
        )}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

type ColorInputProps = {
  value: string;
  onChange: (value: string) => void;
};

export function ColorInput(props: ColorInputProps) {
  const { value, onChange } = props;

  return (
    <div className="flex w-full items-center rounded-md border border-gray-200 px-2">
      <ColorPicker color={value} onColorChange={onChange} />

      <HexColorInput
        color={value}
        onChange={onChange}
        className="w-full max-w-full appearance-none px-2 py-1 text-sm hover:border-gray-300 focus:outline-none"
        prefixed
      />
    </div>
  );
}

type SelectProps = {
  icon?: LucideIcon;
  value: string;
  onChange: (value: string) => void;
  options: {
    value: string;
    label: string;
  }[];
};

function Select(props: SelectProps) {
  const { value, onChange, options, icon: Icon } = props;

  return (
    <div className="relative w-full">
      {Icon && (
        <div className="pointer-events-none absolute inset-y-0 left-2.5 z-20 flex items-center">
          <Icon className="size-3.5 text-gray-500" />
        </div>
      )}

      <SelectNative
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-[30px] w-full pl-8"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </SelectNative>
    </div>
  );
}
