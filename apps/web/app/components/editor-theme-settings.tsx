import { useMemo } from 'react';
import {
  ALargeSmallIcon,
  AlignHorizontalSpaceAroundIcon,
  AlignVerticalSpaceAroundIcon,
  MenuIcon,
  RectangleHorizontalIcon,
  RotateCwIcon,
  SquareRoundCornerIcon,
  type LucideIcon,
} from 'lucide-react';
import { HexColorInput } from 'react-colorful';
import {
  allowedFallbackFonts,
  DEFAULT_FONT,
  loadFont,
  type EditorThemeOptions,
  type FallbackFont,
  type FontFormat,
} from '@maily-to/shared';
import { ColorPicker } from '~/components/skeleton/color-picker';
import { SelectNative } from '~/components/skeleton/select-native';
import { cn } from '~/lib/classname';

type EditorThemeSettingsProps = {
  theme: EditorThemeOptions;
  onChange: (theme: EditorThemeOptions) => void;
  className?: string;
};

/**
 * Sidebar control panel for editing an email's theme (typography, layout,
 * button and link). Shared by the standalone playground editor and the saved
 * template editor.
 */
export function EditorThemeSettings(props: EditorThemeSettingsProps) {
  const { theme, onChange, className } = props;

  return (
    <div className={cn('space-y-10', className)}>
      <TypographySettings
        fontTheme={theme.font}
        setFontTheme={(font) => onChange({ ...theme, font })}
      />

      <LayoutSettings
        containerTheme={theme.container}
        setContainerTheme={(container) => onChange({ ...theme, container })}
        bodyTheme={theme.body}
        setBodyTheme={(body) => onChange({ ...theme, body })}
      />

      <ButtonSettings
        buttonTheme={theme.button}
        setButtonTheme={(button) => onChange({ ...theme, button })}
      />

      <LinkSettings
        linkTheme={theme.link}
        setLinkTheme={(link) => onChange({ ...theme, link })}
      />
    </div>
  );
}

type TypographySettingsProps = {
  fontTheme: EditorThemeOptions['font'];
  setFontTheme: (fontTheme: EditorThemeOptions['font']) => void;
};

const loadedFonts: Set<string> = new Set();

function TypographySettings(props: TypographySettingsProps) {
  const { fontTheme, setFontTheme } = props;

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
          <div className="w-25 shrink-0 grow text-sm">
            <label>Font</label>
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

type LayoutSettingsProps = {
  containerTheme: EditorThemeOptions['container'];
  setContainerTheme: (containerTheme: EditorThemeOptions['container']) => void;
  bodyTheme: EditorThemeOptions['body'];
  setBodyTheme: (bodyTheme: EditorThemeOptions['body']) => void;
};

function LayoutSettings(props: LayoutSettingsProps) {
  const { containerTheme, setContainerTheme, bodyTheme, setBodyTheme } = props;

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
          <div className="w-25 shrink-0 grow text-sm">
            <label>Body</label>
          </div>

          <ColorInput
            value={bodyTheme?.backgroundColor ?? '#000000'}
            onChange={(value) =>
              setBodyTheme({ ...bodyTheme, backgroundColor: value })
            }
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="w-25 shrink-0 grow text-sm">
            <label>Padding</label>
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
          <div className="w-25 shrink-0 grow text-sm">
            <label>Gutter</label>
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
          <div className="w-25 shrink-0 grow text-sm">
            <label>Container</label>
          </div>

          <ColorInput
            value={containerTheme?.backgroundColor ?? '#000000'}
            onChange={(value) =>
              setContainerTheme({ ...containerTheme, backgroundColor: value })
            }
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="w-25 shrink-0 grow text-sm">
            <label>Radius</label>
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
          <div className="w-25 shrink-0 grow text-sm">
            <label>Border Width</label>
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
          <div className="w-25 shrink-0 grow text-sm">
            <label>Border Color</label>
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

type ButtonSettingsProps = {
  buttonTheme: EditorThemeOptions['button'];
  setButtonTheme: (buttonTheme: EditorThemeOptions['button']) => void;
};

function ButtonSettings(props: ButtonSettingsProps) {
  const { buttonTheme, setButtonTheme } = props;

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
          <div className="w-25 shrink-0 grow text-sm">
            <label>Background</label>
          </div>

          <ColorInput
            value={buttonTheme?.backgroundColor ?? '#000000'}
            onChange={(value) =>
              setButtonTheme({ ...buttonTheme, backgroundColor: value })
            }
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="w-25 shrink-0 grow text-sm">
            <label>Text</label>
          </div>

          <ColorInput
            value={buttonTheme?.color ?? '#000000'}
            onChange={(value) =>
              setButtonTheme({ ...buttonTheme, color: value })
            }
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="w-25 shrink-0 grow text-sm">
            <label>Size</label>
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

type LinkSettingsProps = {
  linkTheme: EditorThemeOptions['link'];
  setLinkTheme: (linkTheme: EditorThemeOptions['link']) => void;
};

function LinkSettings(props: LinkSettingsProps) {
  const { linkTheme, setLinkTheme } = props;

  return (
    <div>
      <h3 className="text-sm font-medium">Link</h3>

      <div className="mt-2 space-y-2">
        <div className="flex items-center gap-2">
          <div className="w-25 shrink-0 grow text-sm">
            <label>Color</label>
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
