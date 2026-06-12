import { useState } from 'react';
import { PlusIcon, GlobeIcon, XIcon, StarIcon } from 'lucide-react';
import { cn } from '~/lib/classname';
import {
  getLocaleDisplayName,
  COMMON_LOCALES,
  isValidLocale,
  canonicalizeLocale,
} from '~/lib/locale-utils';

type LocaleSwitcherProps = {
  activeLocale: string;
  availableLocales: string[];
  defaultLocale: string;
  onLocaleChange: (locale: string) => void;
  onAddLocale: (locale: string) => void;
  onRemoveLocale: (locale: string) => void;
  onSetDefaultLocale?: (locale: string) => void;
};

export function LocaleSwitcher(props: LocaleSwitcherProps) {
  const {
    activeLocale,
    availableLocales,
    defaultLocale,
    onLocaleChange,
    onAddLocale,
    onRemoveLocale,
  } = props;

  const [showAddPopover, setShowAddPopover] = useState(false);
  const [customLocale, setCustomLocale] = useState('');

  const handleAddCustom = () => {
    const trimmed = customLocale.trim();
    if (trimmed && isValidLocale(trimmed)) {
      const canonical = canonicalizeLocale(trimmed);
      if (!availableLocales.includes(canonical)) {
        onAddLocale(canonical);
      }
      setCustomLocale('');
      setShowAddPopover(false);
    }
  };

  return (
    <div className="flex items-center gap-1">
      <GlobeIcon className="mr-1 size-4 text-gray-500" />

      {/* Locale tabs */}
      <div className="flex items-center gap-0.5 rounded-lg bg-gray-100 p-0.5">
        {availableLocales.map((locale) => (
          <button
            key={locale}
            className={cn(
              'group relative flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
              locale === activeLocale
                ? 'bg-white text-black shadow-sm'
                : 'text-gray-600 hover:text-black'
            )}
            onClick={() => onLocaleChange(locale)}
            title={`${getLocaleDisplayName(locale)}${locale === defaultLocale ? ' (default)' : ''}`}
          >
            <span>{locale}</span>
            {locale === defaultLocale && (
              <StarIcon className="size-2.5 fill-current text-amber-500" />
            )}
            {locale !== defaultLocale && availableLocales.length > 1 && (
              <XIcon
                className="size-3 text-gray-400 opacity-0 transition-opacity group-hover:opacity-100 hover:!text-red-500"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemoveLocale(locale);
                }}
              />
            )}
          </button>
        ))}
      </div>

      {/* Add locale button */}
      <div className="relative">
        <button
          className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-gray-500 transition-colors hover:bg-gray-100 hover:text-black"
          onClick={() => setShowAddPopover(!showAddPopover)}
        >
          <PlusIcon className="size-3.5" />
          <span>Add</span>
        </button>

        {showAddPopover && (
          <div className="absolute left-0 top-full z-50 mt-1 w-64 rounded-lg border border-gray-200 bg-white p-3 shadow-lg">
            <p className="mb-2 text-xs font-medium text-gray-700">
              Add a locale
            </p>

            {/* Custom input */}
            <div className="mb-2 flex gap-1">
              <input
                className="flex-1 rounded-md border border-gray-200 px-2 py-1 text-xs focus:border-black focus:outline-none"
                placeholder="e.g. pt-BR"
                value={customLocale}
                onChange={(e) => setCustomLocale(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddCustom();
                }}
              />
              <button
                className="rounded-md bg-black px-2 py-1 text-xs text-white disabled:opacity-50"
                disabled={!customLocale.trim() || !isValidLocale(customLocale.trim())}
                onClick={handleAddCustom}
              >
                Add
              </button>
            </div>

            {/* Common locales grid */}
            <div className="max-h-40 overflow-y-auto">
              <div className="flex flex-wrap gap-1">
                {COMMON_LOCALES.filter(
                  (l) => !availableLocales.includes(l.code)
                ).map((l) => (
                  <button
                    key={l.code}
                    className="rounded-md border border-gray-200 px-1.5 py-0.5 text-xs text-gray-600 transition-colors hover:border-black hover:text-black"
                    onClick={() => {
                      onAddLocale(l.code);
                      setShowAddPopover(false);
                    }}
                  >
                    {l.code}
                  </button>
                ))}
              </div>
            </div>

            {/* Close */}
            <button
              className="absolute right-2 top-2 text-gray-400 hover:text-black"
              onClick={() => setShowAddPopover(false)}
            >
              <XIcon className="size-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
