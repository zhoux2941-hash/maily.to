import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import type { TemplateWithVariants } from '~/lib/locale-boundary';

/**
 * Manages the active locale for a template editor.
 * State is driven by the `?locale=` URL search param so it's
 * bookmarkable and survives page refreshes.
 */
export function useActiveLocale(twv: TemplateWithVariants) {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlLocale = searchParams.get('locale');

  const availableLocales = useMemo(
    () => twv.variants.map((v) => v.locale),
    [twv.variants]
  );

  const activeLocale = useMemo(() => {
    if (urlLocale && availableLocales.includes(urlLocale)) {
      return urlLocale;
    }
    return twv.template.defaultLocale;
  }, [urlLocale, availableLocales, twv.template.defaultLocale]);

  const setActiveLocale = useCallback(
    (locale: string) => {
      setSearchParams(
        (prev) => {
          prev.set('locale', locale);
          return prev;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const activeVariant = useMemo(
    () => twv.variants.find((v) => v.locale === activeLocale),
    [twv.variants, activeLocale]
  );

  return {
    activeLocale,
    setActiveLocale,
    availableLocales,
    activeVariant,
    defaultLocale: twv.template.defaultLocale,
  };
}
