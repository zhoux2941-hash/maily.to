import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Editor } from '@maily-to/core';
import { cn } from '~/lib/classname';
import defaultEmailJSON from '~/lib/default-editor-json.json';
import {
  ALargeSmallIcon,
  AlignHorizontalSpaceAroundIcon,
  AlignVerticalSpaceAroundIcon,
  DownloadIcon,
  EyeIcon,
  Loader2Icon,
  MenuIcon,
  RectangleHorizontalIcon,
  RotateCwIcon,
  SquareRoundCornerIcon,
  UploadIcon,
  type LucideIcon,
} from 'lucide-react';
import { ColorPicker } from '~/components/skeleton/color-picker';
import { HexColorInput } from 'react-colorful';
import { SelectNative } from '~/components/skeleton/select-native';
import {
  allowedFallbackFonts,
  DEFAULT_EDITOR_THEME,
  DEFAULT_FONT,
  getMailyCssVariables,
  loadFont,
  type EditorThemeOptions,
  type FallbackFont,
  type FontFormat,
  type TemplateThemeConfig,
  type ThemeValueSource,
  type DeepProvenance,
  resolveTemplateTheme,
  getPresetTheme,
  listPresets,
  getPreset,
  migrateLegacyTheme,
  getProvenanceSource,
  removeOverride,
  type ResolvedTheme,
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
  const theme = searchParams.get(THEME_KEY);
  if (!theme) {
    return {
      themeConfig: { overrides: {} } as TemplateThemeConfig,
    };
  }

  try {
    const parsed = JSON.parse(Base64.decode(theme));
    // Auto-migrate legacy flat format to new TemplateThemeConfig
    const themeConfig = migrateLegacyTheme(parsed);

    if (themeConfig.overrides?.font?.webFont) {
      loadFont(themeConfig.overrides.font);
    }

    return { themeConfig };
  } catch {
    return {
      themeConfig: { overrides: {} } as TemplateThemeConfig,
    };
  }
}

export default function SkeletonEditor(props: Route.ComponentProps) {
  const { loaderData } = props;
  const [themeConfig, setThemeConfig] = useState<TemplateThemeConfig>(
    loaderData.themeConfig
  );
  const editorRef = useRef<TiptapEditor | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Resolve the full theme from the config
  const { resolved, provenance } = useMemo<ResolvedTheme>(() => {
    return resolveTemplateTheme(
      themeConfig,
      getPresetTheme,
      undefined,
      DEFAULT_EDITOR_THEME
    );
  }, [themeConfig]);

  // Persist to URL on every change
  useEffect(() => {
    const base64 = Base64.encodeURI(JSON.stringify(themeConfig));
    window.history.replaceState(
      {},
      '',
      `?${THEME_KEY}=${encodeURIComponent(base64)}`
    );
  }, [themeConfig]);

  // Helper: update a single section of overrides
  const setOverride = useCallback(
    <K extends keyof EditorThemeOptions>(
      section: K,
      value: EditorThemeOptions[K]
    ) => {
      setThemeConfig((prev) => ({
        ...prev,
        overrides: {
          ...prev.overrides,
          [section]: value,
        },
      }));
    },
    []
  );

  // Helper: reset a specific path to preset/default (remove from overrides)
  const resetOverride = useCallback((path: string) => {
    setThemeConfig((prev) => ({
      ...prev,
      overrides: removeOverride(prev.overrides, path),
    }));
  }, []);

  // Preset selection
  const handlePresetChange = useCallback((presetId: string | null) => {
    setThemeConfig((prev) => {
      const next = { ...prev, overrides: { ...prev.overrides } };
      if (presetId) {
        next.presetId = presetId;
      } else {
        delete next.presetId;
      }
      return next;
    });
  }, []);

  // File export
  const handleExportTheme = useCallback(() => {
    const json = JSON.stringify(themeConfig, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `theme-${themeConfig.presetId || 'custom'}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Theme exported successfully');
  }, [themeConfig]);

  // File import
  const handleImportTheme = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target?.result as string);
          const config = migrateLegacyTheme(parsed);
          setThemeConfig(config);
          toast.success('Theme imported successfully');
        } catch {
          toast.error('Invalid theme file');
        }
      };
      reader.readAsText(file);

      // Reset input so the same file can be re-imported
      e.target.value = '';
    },
    []
  );

  const { mutateAsync: previewEmail, isPending } = useMutation({
    mutationFn: async () => {
      const json = editorRef.current?.getJSON();
      return httpPost<{ html: string }>('/api/v1/emails/preview', {
        content: JSON.stringify(json),
        theme: themeConfig,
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

  const presets = useMemo(() => listPresets(), []);

  return (
    <div
      className="flex h-screen w-screen"
      style={getMailyCssVariables(resolved as EditorThemeOptions)}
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
      <div className="w-xs space-y-10 border-l border-gray-200 px-6 pt-6 overflow-y-auto">
        {/* ── Preset & Import/Export Section ── */}
        <div className="space-y-3">
          <h3 className="text-sm font-medium">Theme Preset</h3>

          <SelectNative
            value={themeConfig.presetId ?? ''}
            onChange={(e) =>
              handlePresetChange(e.target.value || null)
            }
            className="h-[30px] w-full rounded-md border border-gray-200 text-sm"
          >
            <option value="">None (custom)</option>
            {presets.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
          </SelectNative>

          {themeConfig.presetId && (
            <p className="text-xs text-gray-500">
              {getPreset(themeConfig.presetId)?.description}
            </p>
          )}

          <div className="flex gap-2">
            <button
              className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-gray-200 px-3 py-1.5 text-xs hover:bg-gray-50"
              onClick={handleExportTheme}
            >
              <DownloadIcon className="size-3" />
              Export JSON
            </button>
            <button
              className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-gray-200 px-3 py-1.5 text-xs hover:bg-gray-50"
              onClick={() => fileInputRef.current?.click()}
            >
              <UploadIcon className="size-3" />
              Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={handleImportTheme}
            />
          </div>
        </div>

        <TypographySettings
          fontTheme={resolved.font}
          setFontTheme={(fontTheme) => setOverride('font', fontTheme)}
          provenance={provenance}
          onReset={resetOverride}
        />

        <LayoutSettings
          containerTheme={resolved.container}
          setContainerTheme={(containerTheme) =>
            setOverride('container', containerTheme)
          }
          bodyTheme={resolved.body}
          setBodyTheme={(bodyTheme) => setOverride('body', bodyTheme)}
          provenance={provenance}
          onReset={resetOverride}
        />
        <ButtonSettings
          buttonTheme={resolved.button}
          setButtonTheme={(buttonTheme) => setOverride('button', buttonTheme)}
          provenance={provenance}
          onReset={resetOverride}
        />
        <LinkSettings
          linkTheme={resolved.link}
          setLinkTheme={(linkTheme) => setOverride('link', linkTheme)}
          provenance={provenance}
          onReset={resetOverride}
        />
      </div>
    </div>
  );
}

// ─── Provenance Badge ─────────────────────────────────────────────────────

const SOURCE_STYLES: Record<
  ThemeValueSource,
  { label: string; color: string; bg: string }
> = {
  defaults: { label: 'default', color: 'text-gray-400', bg: 'bg-gray-100' },
  preset: { label: 'preset', color: 'text-blue-600', bg: 'bg-blue-50' },
  template: { label: 'local', color: 'text-amber-600', bg: 'bg-amber-50' },
  locale: { label: 'locale', color: 'text-emerald-600', bg: 'bg-emerald-50' },
};

function ProvenanceBadge({
  source,
  onReset,
}: {
  source?: ThemeValueSource;
  onReset?: () => void;
}) {
  const src = source ?? 'defaults';
  const style = SOURCE_STYLES[src];
  const isLocal = src === 'template' || src === 'locale';

  return (
    <span className="inline-flex items-center gap-1">
      <span
        className={cn(
          'inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[10px] leading-none font-medium',
          style.bg,
          style.color
        )}
      >
        <span
          className={cn(
            'inline-block size-1.5 rounded-full',
            src === 'preset'
              ? 'bg-blue-500'
              : src === 'template'
                ? 'bg-amber-500'
                : src === 'locale'
                  ? 'bg-emerald-500'
                  : 'bg-gray-400'
          )}
        />
        {style.label}
      </span>
      {isLocal && onReset && (
        <button
          className="text-[10px] text-gray-400 hover:text-gray-600 underline"
          onClick={onReset}
          title="Reset to preset value"
        >
          reset
        </button>
      )}
    </span>
  );
}

// ─── Typography Settings ──────────────────────────────────────────────────

type TypographySettingsProps = {
  fontTheme: EditorThemeOptions['font'];
  setFontTheme: (fontTheme: EditorThemeOptions['font']) => void;
  provenance: DeepProvenance<any>;
  onReset: (path: string) => void;
};

const loadedFonts: Set<string> = new Set();

function TypographySettings(props: TypographySettingsProps) {
  const { fontTheme, setFontTheme, provenance, onReset } = props;

  const fontSource = getProvenanceSource(provenance, 'font.fontFamily');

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

  return (
    <div>
      <h3 className="text-sm font-medium">Typography</h3>

      <div className="mt-2 space-y-2">
        <div className="flex items-center gap-2">
          <div className="flex w-25 shrink-0 items-center justify-between text-sm">
            <label>Font</label>
            <ProvenanceBadge
              source={fontSource}
              onReset={() => onReset('font')}
            />
          </div>

          <Select
            icon={ALargeSmallIcon}
            value={fontTheme?.fontFamily ?? ''}
            onChange={async (value) => {
              if (value === 'Default') {
                setFontTheme(null);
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

                setFontTheme(newFont);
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
        </div>

        {fontTheme?.fontFamily && (
          <div className="flex items-center gap-2">
            <div className="w-25 shrink-0 grow text-sm">
              <label>Fallback</label>
            </div>

            <Select
              icon={RotateCwIcon}
              value={fontTheme?.fallbackFontFamily ?? ''}
              onChange={(value) =>
                setFontTheme({
                  fontFamily: fontTheme?.fontFamily ?? DEFAULT_FONT.fontFamily,
                  fallbackFontFamily: value as FallbackFont,
                })
              }
              options={allowedFallbackFonts.map((font) => ({
                value: font,
                label: font,
              }))}
            />
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Layout Settings ──────────────────────────────────────────────────────

type LayoutSettingsProps = {
  containerTheme: EditorThemeOptions['container'];
  setContainerTheme: (containerTheme: EditorThemeOptions['container']) => void;
  bodyTheme: EditorThemeOptions['body'];
  setBodyTheme: (bodyTheme: EditorThemeOptions['body']) => void;
  provenance: DeepProvenance<any>;
  onReset: (path: string) => void;
};

function LayoutSettings(props: LayoutSettingsProps) {
  const {
    containerTheme,
    setContainerTheme,
    bodyTheme,
    setBodyTheme,
    provenance,
    onReset,
  } = props;

  const bodyPaddingTop = parseInt(String(bodyTheme?.paddingTop ?? '0'));
  const bodyPaddingRight = parseInt(String(bodyTheme?.paddingRight ?? '0'));

  const paddingTop = parseInt(String(containerTheme?.paddingTop ?? '0'));
  const paddingRight = parseInt(String(containerTheme?.paddingRight ?? '0'));

  const borderRadius = parseInt(String(containerTheme?.borderRadius ?? '0'));
  const borderWidth = parseInt(String(containerTheme?.borderWidth ?? '0'));

  return (
    <div>
      <h3 className="text-sm font-medium">Layout</h3>

      <div className="mt-2 space-y-2">
        <div className="flex items-center gap-2">
          <div className="flex w-25 shrink-0 items-center justify-between text-sm">
            <label>Body</label>
            <ProvenanceBadge
              source={getProvenanceSource(provenance, 'body.backgroundColor')}
              onReset={() => onReset('body.backgroundColor')}
            />
          </div>

          <ColorInput
            value={bodyTheme?.backgroundColor ?? '#000000'}
            onChange={(value) =>
              setBodyTheme({ ...bodyTheme, backgroundColor: value })
            }
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="flex w-25 shrink-0 items-center justify-between text-sm">
            <label>Padding</label>
            <ProvenanceBadge
              source={getProvenanceSource(provenance, 'container.paddingTop')}
              onReset={() => {
                onReset('container.paddingTop');
                onReset('container.paddingBottom');
                onReset('container.paddingRight');
                onReset('container.paddingLeft');
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <NumberInput
              value={paddingTop}
              onChange={(value) => {
                const padding = `${value}px`;
                setContainerTheme({
                  ...containerTheme,
                  paddingTop: padding,
                  paddingBottom: padding,
                });
              }}
              icon={AlignVerticalSpaceAroundIcon}
            />
            <NumberInput
              value={paddingRight}
              onChange={(value) => {
                const padding = `${value}px`;
                setContainerTheme({
                  ...containerTheme,
                  paddingRight: padding,
                  paddingLeft: padding,
                });
              }}
              icon={AlignHorizontalSpaceAroundIcon}
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex w-25 shrink-0 items-center justify-between text-sm">
            <label>Gutter</label>
            <ProvenanceBadge
              source={getProvenanceSource(provenance, 'body.paddingTop')}
              onReset={() => {
                onReset('body.paddingTop');
                onReset('body.paddingBottom');
                onReset('body.paddingRight');
                onReset('body.paddingLeft');
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <NumberInput
              value={bodyPaddingTop}
              onChange={(value) => {
                const padding = `${value}px`;
                setBodyTheme({
                  ...bodyTheme,
                  paddingTop: padding,
                  paddingBottom: padding,
                });
              }}
              icon={AlignVerticalSpaceAroundIcon}
            />
            <NumberInput
              value={bodyPaddingRight}
              onChange={(value) => {
                const padding = `${value}px`;
                setBodyTheme({
                  ...bodyTheme,
                  paddingRight: padding,
                  paddingLeft: padding,
                });
              }}
              icon={AlignHorizontalSpaceAroundIcon}
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex w-25 shrink-0 items-center justify-between text-sm">
            <label>Container</label>
            <ProvenanceBadge
              source={getProvenanceSource(
                provenance,
                'container.backgroundColor'
              )}
              onReset={() => onReset('container.backgroundColor')}
            />
          </div>

          <ColorInput
            value={containerTheme?.backgroundColor ?? '#000000'}
            onChange={(value) =>
              setContainerTheme({ ...containerTheme, backgroundColor: value })
            }
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="flex w-25 shrink-0 items-center justify-between text-sm">
            <label>Radius</label>
            <ProvenanceBadge
              source={getProvenanceSource(provenance, 'container.borderRadius')}
              onReset={() => onReset('container.borderRadius')}
            />
          </div>

          <NumberInput
            value={borderRadius}
            onChange={(value) =>
              setContainerTheme({
                ...containerTheme,
                borderRadius: `${value}px`,
              })
            }
            icon={SquareRoundCornerIcon}
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="flex w-25 shrink-0 items-center justify-between text-sm">
            <label>Border Width</label>
            <ProvenanceBadge
              source={getProvenanceSource(provenance, 'container.borderWidth')}
              onReset={() => onReset('container.borderWidth')}
            />
          </div>

          <NumberInput
            value={borderWidth}
            onChange={(value) =>
              setContainerTheme({
                ...containerTheme,
                borderWidth: `${value}px`,
              })
            }
            icon={MenuIcon}
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="flex w-25 shrink-0 items-center justify-between text-sm">
            <label>Border Color</label>
            <ProvenanceBadge
              source={getProvenanceSource(provenance, 'container.borderColor')}
              onReset={() => onReset('container.borderColor')}
            />
          </div>

          <ColorInput
            value={containerTheme?.borderColor ?? '#000000'}
            onChange={(value) =>
              setContainerTheme({ ...containerTheme, borderColor: value })
            }
          />
        </div>
      </div>
    </div>
  );
}

// ─── Button Settings ──────────────────────────────────────────────────────

type ButtonSettingsProps = {
  buttonTheme: EditorThemeOptions['button'];
  setButtonTheme: (buttonTheme: EditorThemeOptions['button']) => void;
  provenance: DeepProvenance<any>;
  onReset: (path: string) => void;
};

function ButtonSettings(props: ButtonSettingsProps) {
  const { buttonTheme, setButtonTheme, provenance, onReset } = props;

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

  return (
    <div>
      <h3 className="text-sm font-medium">Button</h3>

      <div className="mt-2 space-y-2">
        <div className="flex items-center gap-2">
          <div className="flex w-25 shrink-0 items-center justify-between text-sm">
            <label>Background</label>
            <ProvenanceBadge
              source={getProvenanceSource(
                provenance,
                'button.backgroundColor'
              )}
              onReset={() => onReset('button.backgroundColor')}
            />
          </div>

          <ColorInput
            value={buttonTheme?.backgroundColor ?? '#000000'}
            onChange={(value) =>
              setButtonTheme({ ...buttonTheme, backgroundColor: value })
            }
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="flex w-25 shrink-0 items-center justify-between text-sm">
            <label>Text</label>
            <ProvenanceBadge
              source={getProvenanceSource(provenance, 'button.color')}
              onReset={() => onReset('button.color')}
            />
          </div>

          <ColorInput
            value={buttonTheme?.color ?? '#000000'}
            onChange={(value) =>
              setButtonTheme({ ...buttonTheme, color: value })
            }
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="flex w-25 shrink-0 items-center justify-between text-sm">
            <label>Size</label>
            <ProvenanceBadge
              source={getProvenanceSource(provenance, 'button.paddingTop')}
              onReset={() => {
                onReset('button.paddingTop');
                onReset('button.paddingRight');
                onReset('button.paddingBottom');
                onReset('button.paddingLeft');
              }}
            />
          </div>

          <Select
            icon={RectangleHorizontalIcon}
            value={size ?? 'medium'}
            onChange={(value) => {
              setButtonTheme({
                ...buttonTheme,
                paddingTop: `${sizes[value].paddingY}px`,
                paddingRight: `${sizes[value].paddingX}px`,
                paddingBottom: `${sizes[value].paddingY}px`,
                paddingLeft: `${sizes[value].paddingX}px`,
              });
            }}
            options={[
              { value: 'small', label: 'Small' },
              { value: 'medium', label: 'Medium' },
              { value: 'large', label: 'Large' },
            ]}
          />
        </div>
      </div>
    </div>
  );
}

// ─── Link Settings ────────────────────────────────────────────────────────

type LinkSettingsProps = {
  linkTheme: EditorThemeOptions['link'];
  setLinkTheme: (linkTheme: EditorThemeOptions['link']) => void;
  provenance: DeepProvenance<any>;
  onReset: (path: string) => void;
};

function LinkSettings(props: LinkSettingsProps) {
  const { linkTheme, setLinkTheme, provenance, onReset } = props;

  return (
    <div>
      <h3 className="text-sm font-medium">Link</h3>

      <div className="mt-2 space-y-2">
        <div className="flex items-center gap-2">
          <div className="flex w-25 shrink-0 items-center justify-between text-sm">
            <label>Color</label>
            <ProvenanceBadge
              source={getProvenanceSource(provenance, 'link.color')}
              onReset={() => onReset('link.color')}
            />
          </div>

          <ColorInput
            value={linkTheme?.color ?? '#000000'}
            onChange={(value) => setLinkTheme({ ...linkTheme, color: value })}
          />
        </div>
      </div>
    </div>
  );
}

// ─── Shared UI Components ─────────────────────────────────────────────────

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
