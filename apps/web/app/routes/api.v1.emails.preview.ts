import { z } from 'zod';
import type { Route } from './+types/api.v1.emails.preview';
import { render } from '@maily-to/render';
import { serializeZodError } from '~/lib/errors';
import { allowedFallbackFonts, allowedFontFormats } from '@maily-to/shared';

export const DEFAULT_EDITOR_THEME_SCHEMA = z.object({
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
      webFont: z.object({
        url: z.string(),
        format: z.enum(allowedFontFormats),
      }),
    })
    .nullable(),
  colors: z
    .object({
      heading: z.string().optional(),
      paragraph: z.string().optional(),
      horizontal: z.string().optional(),
      footer: z.string().optional(),
      blockquoteBorder: z.string().optional(),
      codeBackground: z.string().optional(),
      codeText: z.string().optional(),
      linkCardTitle: z.string().optional(),
      linkCardDescription: z.string().optional(),
      linkCardBadgeText: z.string().optional(),
      linkCardBadgeBackground: z.string().optional(),
      linkCardSubTitle: z.string().optional(),
    })
    .optional(),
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
 * New inheritable theme config schema — references a preset + sparse overrides.
 */
const TEMPLATE_THEME_CONFIG_SCHEMA = z.object({
  presetId: z.string().optional(),
  overrides: DEFAULT_EDITOR_THEME_SCHEMA.optional(),
  localeOverrides: z
    .record(z.string(), DEFAULT_EDITOR_THEME_SCHEMA)
    .optional(),
});

/**
 * Accepts either the legacy flat format or the new inheritable format.
 */
const THEME_INPUT_SCHEMA = z.union([
  DEFAULT_EDITOR_THEME_SCHEMA,
  TEMPLATE_THEME_CONFIG_SCHEMA,
]);

export async function action(args: Route.ActionArgs) {
  const { request } = args;
  if (request.method !== 'POST') {
    return { status: 405, message: 'Method Not Allowed', errors: [] };
  }

  const body = await request.json();
  const schema = z.object({
    previewText: z.string().optional(),
    content: z.any(),
    theme: THEME_INPUT_SCHEMA.optional(),
    locale: z.string().optional(),
  });

  const { data: bodyData, error } = schema.safeParse(body);
  if (error) {
    return serializeZodError(error);
  }

  const { content, previewText, locale } = bodyData;
  const html = await render(JSON.parse(content), {
    pretty: true,
    preview: previewText,
    theme: bodyData.theme,
    locale,
  });

  return { html };
}
