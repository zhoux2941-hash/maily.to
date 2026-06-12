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
  // Renderer-only theme axes (colors + font sizes). Included so a fully
  // resolved locale theme passes through to preview/send without being
  // silently stripped by zod's default object behavior.
  colors: z
    .object({
      heading: z.string(),
      paragraph: z.string(),
      horizontal: z.string(),
      footer: z.string(),
      blockquoteBorder: z.string(),
      codeBackground: z.string(),
      codeText: z.string(),
      linkCardTitle: z.string(),
      linkCardDescription: z.string(),
      linkCardBadgeText: z.string(),
      linkCardBadgeBackground: z.string(),
      linkCardSubTitle: z.string(),
    })
    .partial()
    .optional(),
  fontSize: z
    .object({
      paragraph: z
        .object({ size: z.string(), lineHeight: z.string() })
        .partial()
        .optional(),
      footer: z
        .object({ size: z.string(), lineHeight: z.string() })
        .partial()
        .optional(),
    })
    .partial()
    .optional(),
});

export async function action(args: Route.ActionArgs) {
  const { request } = args;
  if (request.method !== 'POST') {
    return { status: 405, message: 'Method Not Allowed', errors: [] };
  }

  const body = await request.json();
  const schema = z.object({
    previewText: z.string().optional(),
    content: z.any(),
    theme: DEFAULT_EDITOR_THEME_SCHEMA.optional(),
  });

  const { data: bodyData, error } = schema.safeParse(body);
  if (error) {
    return serializeZodError(error);
  }

  const { content, previewText } = bodyData;
  const html = await render(JSON.parse(content), {
    pretty: true,
    preview: previewText,
    theme: bodyData.theme,
  });

  return { html };
}
