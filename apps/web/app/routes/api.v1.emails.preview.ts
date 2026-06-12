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

/** Per-locale plain text strategy schema */
export const PLAIN_TEXT_STRATEGY_SCHEMA = z
  .object({
    lineBreak: z.string().optional(),
    separator: z.string().optional(),
    cjkFormatting: z.boolean().optional(),
    listBullet: z.string().optional(),
    maxWidth: z.number().optional(),
  })
  .nullable()
  .optional();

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
    // Locale-aware additions
    locale: z.string().optional(),
    plainTextStrategy: PLAIN_TEXT_STRATEGY_SCHEMA,
    /** When true, return plain text instead of HTML */
    plainText: z.boolean().optional(),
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

  // If plain text is requested, do a post-processing pass
  if (bodyData.plainText) {
    const plainText = await render(JSON.parse(content), {
      plainText: true,
      preview: previewText,
    });

    // Apply locale-specific plain text strategy if provided
    const strategy = bodyData.plainTextStrategy;
    let processedText = plainText;

    if (strategy) {
      const lineBreak = strategy.lineBreak || '\n';
      const separator = strategy.separator || '---';

      // Replace default line breaks if custom
      if (lineBreak !== '\n') {
        processedText = processedText.replace(/\n/g, lineBreak);
      }

      // Apply CJK formatting: remove spaces between CJK characters
      if (strategy.cjkFormatting) {
        processedText = processedText.replace(
          /([\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff])\s+([\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff])/g,
          '$1$2'
        );
      }

      // Apply max width wrapping
      if (strategy.maxWidth && strategy.maxWidth > 0) {
        const lines = processedText.split(lineBreak);
        processedText = lines
          .map((line: string) => {
            if (line.length <= strategy.maxWidth!) return line;
            // Simple word-wrap
            const words = line.split(' ');
            const wrapped: string[] = [];
            let current = '';
            for (const word of words) {
              if (current.length + word.length + 1 > strategy.maxWidth!) {
                wrapped.push(current);
                current = word;
              } else {
                current = current ? `${current} ${word}` : word;
              }
            }
            if (current) wrapped.push(current);
            return wrapped.join(lineBreak);
          })
          .join(lineBreak);
      }
    }

    return { html, plainText: processedText };
  }

  return { html };
}
