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
    plainText: z.boolean().optional(),
  });

  const { data: bodyData, error } = schema.safeParse(body);
  if (error) {
    return serializeZodError(error);
  }

  const { content, previewText, plainText } = bodyData;
  const parsedContent = JSON.parse(content);

  // Same content can be rendered as HTML (Copy HTML / Preview) or plain text
  // (Copy Plain Text); the caller decides via the `plainText` flag.
  if (plainText) {
    const text = await render(parsedContent, {
      plainText: true,
      preview: previewText,
      theme: bodyData.theme,
    });

    return { text };
  }

  const html = await render(parsedContent, {
    pretty: true,
    preview: previewText,
    theme: bodyData.theme,
  });

  return { html };
}
