import { z } from 'zod';
import { allowedFallbackFonts, allowedFontFormats } from '@maily-to/shared';

/**
 * A flat theme (or a partial override of one). Every field is optional so the
 * same schema validates both a full theme and a partial set of overrides.
 */
export const flatThemeSchema = z.object({
  container: z
    .object({
      backgroundColor: z.string().optional(),
      maxWidth: z.string().optional(),
      minWidth: z.string().optional(),

      paddingTop: z.string().optional(),
      paddingRight: z.string().optional(),
      paddingBottom: z.string().optional(),
      paddingLeft: z.string().optional(),

      borderRadius: z.string().optional(),
      borderWidth: z.string().optional(),
      borderColor: z.string().optional(),
    })
    .optional(),
  body: z
    .object({
      backgroundColor: z.string().optional(),
      paddingTop: z.string().optional(),
      paddingRight: z.string().optional(),
      paddingBottom: z.string().optional(),
      paddingLeft: z.string().optional(),
    })
    .optional(),
  button: z
    .object({
      backgroundColor: z.string().optional(),
      color: z.string().optional(),
      paddingTop: z.string().optional(),
      paddingRight: z.string().optional(),
      paddingBottom: z.string().optional(),
      paddingLeft: z.string().optional(),
    })
    .optional(),
  link: z
    .object({
      color: z.string().optional(),
    })
    .optional(),
  font: z
    .object({
      fontFamily: z.string(),
      fallbackFontFamily: z.enum(allowedFallbackFonts),
      webFont: z
        .object({
          url: z.string(),
          format: z.enum(allowedFontFormats),
        })
        .optional(),
    })
    .nullable()
    .optional(),
  // Renderer-only fields (the editor does not edit these, but a payload may carry them).
  colors: z.record(z.string()).optional(),
  fontSize: z
    .object({
      paragraph: z
        .object({
          size: z.string().optional(),
          lineHeight: z.string().optional(),
        })
        .optional(),
      footer: z
        .object({
          size: z.string().optional(),
          lineHeight: z.string().optional(),
        })
        .optional(),
    })
    .optional(),
});

/**
 * The inheritable theme wire format: a preset reference plus template/locale
 * overrides. `.strict()` makes this disjoint from a flat theme so the union below
 * can discriminate without silently dropping flat-theme keys.
 */
export const inheritableThemeSchema = z
  .object({
    presetId: z.string().optional(),
    preset: flatThemeSchema.optional(),
    overrides: flatThemeSchema.optional(),
    locales: z.record(flatThemeSchema).optional(),
  })
  .strict();

/**
 * Accepts either the structured inheritable theme or a legacy flat theme. The
 * resolver (`resolveTheme`) normalizes both, so callers can forward this as-is.
 */
export const themeRequestSchema = z.union([
  inheritableThemeSchema,
  flatThemeSchema,
]);
